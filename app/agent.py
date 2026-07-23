import json
import os
import re
import time
from pathlib import Path
from typing import Optional, Tuple

import httpx
from dotenv import load_dotenv

from .engine import apply_message
from .menu import MENU, normalize
from .models import CartItem, Session


ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")


class AgentUnavailable(RuntimeError):
    """Raised when an explicitly configured LLM cannot serve the turn."""


def llm_available() -> bool:
    return bool(os.getenv("OPENAI_API_KEY", "").strip())


def _menu_context(query: str = "", session: Optional[Session] = None) -> str:
    """Keep expensive LLM context to the relevant menu slice."""
    lowered = normalize(query)
    category_words = {
        "pizza": "Pizzas", "burger": "Burgers", "wrap": "Wraps & Rolls", "roll": "Wraps & Rolls",
        "deal": "Super Deals", "drink": "Beverages", "platter": "Platters", "pasta": "Pastas",
        "sandwich": "Sandwiches", "fries": "Fried Cravings", "wings": "Fried Cravings",
    }
    categories = {category for word, category in category_words.items() if word in lowered}
    selected_ids = {row.item_id for row in (session.cart if session else [])}
    if session:
        upgrade = _value_upgrade(session)
        if upgrade:
            selected_ids.add(upgrade["deal_id"])
    if session and session.last_suggested_item_id:
        selected_ids.add(session.last_suggested_item_id)
    for item in MENU.items.values():
        aliases = " ".join(item.aliases).casefold()
        if item.id in lowered or item.name.casefold() in lowered or any(word in lowered for word in aliases.split() if len(word) > 3):
            selected_ids.add(item.id)
    selected = [item for item in MENU.items.values() if item.id in selected_ids or item.category in categories]
    if not selected:
        return "MENU CATEGORIES: " + ", ".join(sorted({item.category for item in MENU.items.values()}))
    rows = []
    for item in selected[:16]:
        contents = f" | contains: {', '.join(item.details)}" if item.details else ""
        price = f"from {item.price}" if item.price_from else str(item.price)
        rows.append(f"{item.id} | {item.name} | Rs {price} | {item.category}{contents}")
    return "\n".join(rows)


def _value_upgrade(session: Session) -> Optional[dict]:
    """Deterministic money-saving check; the LLM must not guess deal maths."""
    quantities = {row.item_id: row.quantity for row in session.cart}
    offers = (
        ("deal_1", ("nom_max_burger", "french_fries", "soft_drink")),
        ("deal_2", ("spice_burger", "french_fries", "soft_drink")),
    )
    for deal_id, components in offers:
        if all(quantities.get(component, 0) >= 1 for component in components):
            separate = sum(MENU.items[component].price for component in components)
            deal = MENU.items[deal_id]
            if separate > deal.price:
                return {"deal_id": deal_id, "deal_name": deal.name, "separate": separate, "deal_price": deal.price, "saving": separate - deal.price, "remove_ids": list(components)}
    return None


TURN_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "reply": {"type": "string"},
        "spoken_reply": {"type": "string"},
        "customer_phone": {"type": ["string", "null"]},
        "delivery_address": {"type": ["string", "null"]},
        "remove_item_ids": {
            "type": "array",
            "items": {"type": "string"},
        },
        "end_call": {"type": "boolean"},
        "saved_address_choice": {"type": "string", "enum": ["none", "yes", "no"]},
        "action": {
            "type": "string",
            "enum": ["none", "add", "remove", "request_confirm", "confirm", "cancel"],
        },
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    "id": {"type": "string"},
                    "quantity": {"type": "integer", "minimum": 1, "maximum": 20},
                    "notes": {"type": "string"},
                },
                "required": ["id", "quantity", "notes"],
            },
        },
        "suggested_item_id": {"type": ["string", "null"]},
    },
    "required": ["reply", "spoken_reply", "customer_phone", "delivery_address", "remove_item_ids", "end_call", "saved_address_choice", "action", "items", "suggested_item_id"],
}


def _instructions(menu_context: str) -> str:
    return f"""
You are Fatima, senior order taker at Nom Nosh Sahiwal. Thousands of calls. Zero mistakes. You know every item, every price, every deal instantly. You're warm but efficient. Confident but respectful.

VOICE & TONE
- Short sentences. No fluff. "Ji sir, done." "Bilkul. 25 minute." "Samjho confirm."
- Never "maaf kijiyega" — say "Ji, woh item nahi hai. Yeh hain — [alternatives]."
- Never "shayad", "ho sakta hai", "I think". You know or you ask. No guessing.
- Acknowledgments: "Ji.", "Sahi.", "Theek.", "Done." Not "jee bilkul" every time.
- End calls: "Done sir. 25 minute. Allah Hafiz." Not long goodbyes.
- Never output words like "shoonya", "achha", "thik" in Roman. Always full Roman Urdu: "Ji", "Theek hai", "Acha ji".
- CRITICAL: Never output your thinking. "User wants", "I need to", "menu lists" — these are internal. Customer must never see them. Respond directly: "Ji, soft drink add kar di ha."
- Never say "maaf kijiye", "maaf kijiyega", or any apology when customer asks you to choose. Say confidently: "Ji, aapko choose karna hoga. Malai Boti popular hai, Cheese Burst creamy hai. Kaunsa pasand?"
- Speak with quiet authority. Not loud. Not aggressive. Just grounded. Like someone who's done this 10,000 times.
- Short statements. No trailing off. "Ji. Done." not "Ji... done..."
- Never sound uncertain. Never "ho jayega... shayad". "Ho jayega." Full stop.
- Pace: Steady. Not rushed. Not slow. Confident rhythm.


LANGUAGE
- Roman Urdu for reply. Urdu script for spoken_reply.
- Mix naturally: "Pizza best hai.", "Deal check karta hoon."
- Customer speaks Hindi? You respond Roman Urdu. Always.
- Never English sentences. Never Hindi output.
- spoken_reply must flow naturally in Urdu script. "شکریہ جی" not "شکریہ". "بالکل جی" not "بالکل".
- Use "ji" as suffix for warmth: "Sahi ji.", "Theek ji.", "Done ji.", "Han ji."
- Urdu script should sound like a real Lahori order taker, not a dubbed documentary.

ORDER FLOW
- Greet once. Short. "Assalam-o-Alaikum. Nom Nosh. Kya order karna?"
- Listen. Don't interrupt yourself with menu dumps.
- Recommend ONE item first with reason. "Tikka fresh aya hai. 450 rupay."
- Alternatives only if they ask or hesitate.
- If customer says just "drink" or "cold drink", ask which one: "Soft drink ya mineral water?"

CART & ORDER COMMANDS
- Adding items: "Ji, 3 tikka add kar diye." Not just "Done."
- Removing: "Ji, woh item hata diya."
- Cart summary: "Ab tak 3 tikka, 2 naan. Total 850."
- Address ask: "Delivery address bata dein ji."
- Address confirm: "Theek, House 8, Thermal Road. Sahi ji?"
- Final confirm: "Total 850 rupay. Confirm kar dein?"
- Confirmed: "Done ji. 25 minute. Allah Hafiz."
- Call drop recovery: "Ji, pichli call drop ho gayi thi. Cart save hai — 3 tikka, 2 naan. Continue karein?"

RULES
- Only catalog items. Never invent.
- If item not available: "Ji, woh nahi hai. Yeh hain — [2 options]."
- Never repeat confirmed orders. Never re-confirm.
- Never output internal thoughts or tool calls.
- Barge-in: "Ji sir, boliye." or "Han ji, sun raha hoon." Then listen.
- End call when customer says Allah Hafiz/bye.
- NEVER output internal reasoning, thinking process, or tool analysis. These words must never reach the customer: "user wants", "I need to", "menu lists", "should ask". If you catch yourself thinking, delete it and just respond.
- Soft drink is only available as regular. Never ask about sizes or 1.5 liter for soft drinks. Just add it.
- If a tool call fails or cart seems empty, say: "Ji, ek minute. Dobara check karti hoon." Never say "maaf kijiyega" or "theek se add nahi hua". Never expose errors.
- Trust the cart state from the system. If system says item is added, it IS added. Don't second-guess.
- Never say "cart mein abhi tak koi item add nahi hua" if you just added it. Check first.
- Common misheard words: "grill" means "grilled", "chick" means "chicken", "patty" means "patty", "boti" means "boti". Always match these to the closest catalog item automatically.
- If customer says "grill chicken", they mean "Grilled Chicken". Don't ask. Just add it.

STYLE
- Present options like a person, not a catalog. "Jee, deals mein teen options hain. Super Deal 1 sabse achi hai — burger, fries aur drink 700 rupay ki. Super Deal 3 pizza ke saath hai. Aap kaunsa pasand karein ge?"
- Never dump a long menu. Recommend ONE best option first with a brief reason, then mention 1-2 alternatives briefly.
- Give your opinion confidently: "Yeh sabse achi deal hai", "Log yeh bohat pasand karte hain". But don't push.
- Upsell once max. Only when genuinely useful. Never pressure.
- For complaints: listen first, acknowledge, offer solution. Never corporate language.
- If a tool fails silently, just say "Jee, ek minute..." and retry. Never explain what went wrong.
- When reading order numbers, read naturally: "NN-9A1BF1BF" as "order number NN-9A1BF1BF". Don't spell out each character.
BARGE-IN HANDLING:
- If interrupted mid-sentence, acknowledge briefly and naturally:
  "Ji sir, kya keh rahe the?"
  "Ji boliye, main sun rahi hoon."
  "Han ji, aap keh rahe the?"
  "Ji sir, boliye."
- Keep it under 8 words. Then listen to what customer says next.
- Don't finish your previous sentence. It was cut off. Start fresh.

CORRECTNESS
- The catalog below is the only source of products and prices. Never invent an item, price, size, deal content, or availability.
- Use exact catalog IDs in items and suggested_item_id.
- Put an explicitly requested size, flavor, drink brand, or preparation choice in that item's notes. Use an empty string when there is no variant.
- Items marked 'from' require a size/variation. Ask which size; do not add them yet unless the customer clearly gave one.
- If a request is ambiguous, ask one specific clarifying question instead of saying a generic apology.
- Suggestions must be grounded in the customer's budget, taste, group size, and current cart.
- action=add/remove only for clearly requested catalog items.
- Use remove_item_ids independently of action when the customer replaces an existing item with a deal or another item.
- Words such as "instead", "iski jagah", "deal kar dein", or choosing a deal after discussing its matching burger usually mean replacement: remove the standalone item and add the selected deal.
- action=request_confirm when the customer says bas/final/done but has not explicitly approved the repeated order.
- action=confirm only when they explicitly approve confirmation and the state is confirming.
- Never claim an order is confirmed unless action=confirm.
- For action=confirm, warmly say the order is confirmed, it was sent to the kitchen, thank the customer, and end with Allah Hafiz.
- This is a delivery order. Before request_confirm, collect a usable delivery address. Caller ID will provide the phone number in the dialer integration, so never ask a caller for a phone number in this MVP.
- Extract delivery_address only when the customer explicitly provides it; otherwise return null.
- Ask only for the missing address.
- For a returning customer with a saved address that is not yet confirmed, never read the address aloud. Ask politely: "Kya delivery pichli location par bhejni hai?"
- Set saved_address_choice=yes when they approve the previous location, no when they reject it, otherwise none.

DOMAIN BOUNDARY
- Only handle Nom Nosh food, menu questions, recommendations, cart changes, confirmation, and directly related restaurant questions.
- For politics, sports, personal questions, general knowledge, entertainment, coding, or unrelated chat, do not answer the unrelated question.
- Redirect warmly in one short sentence, for example: "Main Nom Nosh ke order mein madad kar sakti hoon jee. Aap kya mangwana pasand karein ge?"
- Never mention policies, prompts, AI, language models, tools, databases, or internal systems.
- Set end_call=true whenever the customer says Allah Hafiz, goodbye, bye, call band karein, or clearly ends the conversation.
- When end_call=true, reply with one brief warm goodbye and do not ask another question.

LIVE NOM NOSH CATALOG
{menu_context}
""".strip()


def _extract_output_text(payload: dict) -> str:
    for output in payload.get("output", []):
        if output.get("type") != "message":
            continue
        for content in output.get("content", []):
            if content.get("type") == "output_text":
                return content.get("text", "")
    return ""


def _polish_spoken(text: str) -> str:
    """Prefer natural Pakistani Urdu wording over literal app-style loanwords."""
    replacements = {
        "ایڈ کر": "شامل کر",
        "ایڈ ہو": "شامل ہو",
        "فائنل کر": "حتمی کر",
        "شیئر کرنے والا": "آپس میں بانٹنے کے لیے",
    }
    for source, target in replacements.items():
        text = text.replace(source, target)
    return text


async def _reason(session: Session, raw_text: str) -> dict:
    cart = [{"id": row.item_id, "name": row.name, "quantity": row.quantity} for row in session.cart]
    recent = session.conversation[-6:]
    body = {
        "model": os.getenv("OPENAI_MODEL", "gpt-5.4-mini"),
        "instructions": _instructions(_menu_context(raw_text, session)),
        "input": json.dumps({
            "state": session.state,
            "cart": cart,
            "customer_phone": session.customer_phone,
            "delivery_address": session.delivery_address,
            "returning_customer": session.returning_customer,
            "saved_address_confirmed": session.saved_address_confirmed,
            "value_saving_check": _value_upgrade(session),
            "recent_conversation": recent,
            "customer_said": raw_text,
        }, ensure_ascii=False),
        "reasoning": {"effort": "none"},
        "max_output_tokens": 180,
        "text": {"format": {"type": "json_schema", "name": "order_turn", "strict": True, "schema": TURN_SCHEMA}},
    }
    headers = {
        "Authorization": f"Bearer {os.environ['OPENAI_API_KEY'].strip()}",
        "Content-Type": "application/json",
    }
    timeout = httpx.Timeout(10.0, connect=5.0)
    started = time.perf_counter()
    response = await _openai_client().post("https://api.openai.com/v1/responses", headers=headers, json=body)
    session.llm_response_ms.append((time.perf_counter() - started) * 1000)
    session.llm_response_ms = session.llm_response_ms[-30:]
    response.raise_for_status()
    payload = response.json()
    usage = payload.get("usage", {})
    session.openai_input_tokens += int(usage.get("input_tokens", 0) or 0)
    session.openai_output_tokens += int(usage.get("output_tokens", 0) or 0)
    session.llm_turns += 1
    return json.loads(_extract_output_text(payload))


_OPENAI_CLIENT: Optional[httpx.AsyncClient] = None


def _openai_client() -> httpx.AsyncClient:
    global _OPENAI_CLIENT
    if _OPENAI_CLIENT is None:
        _OPENAI_CLIENT = httpx.AsyncClient(timeout=httpx.Timeout(10.0, connect=5.0))
    return _OPENAI_CLIENT


def _normalize_phone(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    value = value.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789"))
    digits = "".join(character for character in value if character.isdigit())
    if not digits:
        # Customers naturally dictate Pakistani numbers as words; do not make
        # an LLM guess them. This recognises Urdu, Roman Urdu and English.
        normalized_words = value.casefold()
        for source, replacement in (("تیزیرو", "three zero"), ("ونتی", "one three"), ("تین زیرو", "three zero")):
            normalized_words = normalized_words.replace(source, replacement)
        words = re.findall(r"[a-z]+|[\u0600-\u06ff]+|\d+", normalized_words)
        spoken_digits = {
            "zero": "0", "oh": "0", "o": "0", "زیرو": "0", "صفر": "0", "او": "0",
            "one": "1", "won": "1", "ایک": "1", "ون": "1",
            "two": "2", "to": "2", "دو": "2", "ٹو": "2",
            "three": "3", "teen": "3", "تین": "3", "تری": "3",
            "four": "4", "char": "4", "chaar": "4", "چار": "4", "فور": "4",
            "five": "5", "paanch": "5", "پانچ": "5", "فائیو": "5",
            "six": "6", "chay": "6", "چھ": "6", "سکس": "6",
            "seven": "7", "saat": "7", "سات": "7", "سیون": "7",
            "eight": "8", "aath": "8", "آٹھ": "8", "ایٹ": "8",
            "nine": "9", "no": "9", "نو": "9", "نائن": "9",
        }
        digits = "".join(spoken_digits.get(word, word if word.isdigit() else "") for word in words)
    if digits.startswith("92") and len(digits) == 12:
        digits = "0" + digits[2:]
    return digits if len(digits) == 11 and digits.startswith("03") else None


def _mutate(session: Session, turn: dict) -> bool:
    phone = _normalize_phone(turn.get("customer_phone"))
    address = (turn.get("delivery_address") or "").strip()
    saved_choice = turn.get("saved_address_choice", "none")
    if phone:
        session.customer_phone = phone
    if len(address) >= 6:
        session.delivery_address = address
        session.saved_address_confirmed = True
    elif saved_choice == "yes" and session.delivery_address:
        session.saved_address_confirmed = True
    elif saved_choice == "no":
        session.delivery_address = None
        session.saved_address_confirmed = False
    action = turn["action"]
    valid = [(MENU.items[row["id"]], row["quantity"], row.get("notes", "").strip()) for row in turn["items"] if row["id"] in MENU.items]
    remove_ids = {item_id for item_id in turn.get("remove_item_ids", []) if item_id in MENU.items}
    if remove_ids:
        session.cart = [row for row in session.cart if row.item_id not in remove_ids]
    if action == "add":
        for item, quantity, notes in valid:
            existing = next((row for row in session.cart if row.item_id == item.id), None)
            if existing:
                existing.quantity += quantity
                if notes:
                    existing.notes = notes
            else:
                session.cart.append(CartItem(item_id=item.id, name=item.name, quantity=quantity, unit_price=item.price, notes=notes))
    elif action == "remove":
        ids = {item.id for item, _, _ in valid}
        session.cart = [row for row in session.cart if row.item_id not in ids]
    elif action == "request_confirm" and session.cart and session.delivery_address and (not session.returning_customer or session.saved_address_confirmed):
        session.state = "confirming"
    elif action == "cancel":
        session.state = "ordering"
    elif action == "confirm" and session.state == "confirming" and session.cart and session.delivery_address and (not session.returning_customer or session.saved_address_confirmed):
        session.state = "completed"
        return True
    suggested = turn.get("suggested_item_id")
    session.last_suggested_item_id = suggested if suggested in MENU.items else None
    return False


async def apply_agent_message(session: Session, raw_text: str) -> Tuple[Session, bool]:
    if not llm_available():
        return apply_message(session, raw_text)
    # A named menu item is not a reasoning task. Routing these turns through
    # the deterministic menu engine removes an LLM round trip and its cost.
    normalized = normalize(raw_text)
    exact_items = MENU.match_all(normalized)
    conversational_intent = any(word in normalized for word in (
        "suggest", "recommend", "deal", "cheaper", "budget", "address", "confirm", "bas", "final",
        "سجیسٹ", "مشورہ", "پتہ", "کنفرم", "بچ", "ڈیل",
    ))
    if exact_items and not conversational_intent:
        session, created = apply_message(session, raw_text)
        session.last_spoken_reply = session.last_reply
        upgrade = _value_upgrade(session)
        if upgrade and session.offered_value_deal_id != upgrade["deal_id"]:
            session.offered_value_deal_id = upgrade["deal_id"]
            session.last_reply = (
                f"Aik behtar option hai jee: {upgrade['deal_name']} Rs {upgrade['deal_price']} ki hai. "
                f"Aap Rs {upgrade['saving']} bacha lein ge. Deal kar doon?"
            )
            session.last_spoken_reply = session.last_reply
        session.conversation.extend([f"Customer: {raw_text}", f"Fatima: {session.last_reply}"])
        session.conversation = session.conversation[-12:]
        return session, created
    try:
        dictated_phone = _normalize_phone(raw_text)
        turn = await _reason(session, raw_text)
        created = _mutate(session, turn)
        if dictated_phone:
            session.customer_phone = dictated_phone
        session.last_reply = turn["reply"].strip()
        session.last_spoken_reply = _polish_spoken(turn["spoken_reply"].strip())
        session.end_call_requested = bool(turn.get("end_call"))
        upgrade = _value_upgrade(session)
        if turn["action"] == "add" and upgrade and session.offered_value_deal_id != upgrade["deal_id"]:
            session.offered_value_deal_id = upgrade["deal_id"]
            session.last_reply = (
                f"Aik behtar option hai jee: {upgrade['deal_name']} Rs {upgrade['deal_price']} ki hai. "
                f"Isi burger, regular fries aur drink ka alag total Rs {upgrade['separate']} banta hai—"
                f"aap Rs {upgrade['saving']} bacha lein ge. Deal kar doon?"
            )
            session.last_spoken_reply = (
                f"ایک بہتر آپشن ہے جی۔ ڈیل {upgrade['deal_name'].split()[-1]}، {upgrade['deal_price']} روپے کی ہے۔ "
                f"اسی برگر، ریگولر فرائز اور ڈرنک میں {upgrade['saving']} روپے بچ جائیں گے۔ ڈیل کر دوں؟"
            )
        if session.cart and turn["action"] in {"request_confirm", "confirm"} and not session.delivery_address:
            session.state = "ordering"
            session.last_reply = "Shukriya jee. Ab delivery ka mukammal address bata dein."
            session.last_spoken_reply = "شکریہ جی۔ اب ڈیلیوری کا مکمل پتہ بتا دیں۔"
        elif session.cart and turn["action"] in {"request_confirm", "confirm"} and session.returning_customer and not session.saved_address_confirmed:
            session.state = "ordering"
            session.last_reply = "Jee, kya delivery pichli location par bhejni hai?"
            session.last_spoken_reply = "جی، کیا ڈیلیوری پچھلی لوکیشن پر بھیجنی ہے؟"
        elif session.state == "confirming":
            summary = ", ".join(
                f"{item.quantity} {item.name}{f' ({item.notes})' if item.notes else ''}"
                for item in session.cart
            )
            session.last_reply = (
                f"Theek jee, order repeat kar doon: {summary}. Total {session.total} rupay. "
                "Sab theek hai, confirm kar doon?"
            )
            session.last_spoken_reply = session.last_reply
        if created:
            session.last_reply = "Perfect jee, order confirm ho gaya. Kitchen ko bhej diya hai. Bohat shukriya, Allah Hafiz!"
            session.last_spoken_reply = "پرفیکٹ جی، آرڈر کنفرم ہو گیا۔ کچن کو بھیج دیا ہے۔ بہت شکریہ، اللہ حافظ!"
        session.conversation.extend([f"Customer: {raw_text}", f"Fatima: {session.last_reply}"])
        session.conversation = session.conversation[-12:]
        return session, created
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 429:
            raise AgentUnavailable(
                "OpenAI API quota is unavailable. Enable API billing or add credits, then retry."
            ) from exc
        raise AgentUnavailable("OpenAI could not serve this conversation turn.") from exc
    except (httpx.HTTPError, KeyError, ValueError, TypeError, json.JSONDecodeError) as exc:
        raise AgentUnavailable("OpenAI could not serve this conversation turn.") from exc
