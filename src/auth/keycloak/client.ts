import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url:
    import.meta.env.VITE_KEYCLOAK_URL ||
    "http://localhost:8080",
  realm:
    import.meta.env.VITE_KEYCLOAK_REALM ||
    "devetroon-voice",
  clientId:
    import.meta.env.VITE_KEYCLOAK_CLIENT_ID ||
    "devetroon-voice-web",
});

export default keycloak;