import {
  listCalls,
  type Call,
  type CallDirection,
  type CallStatus,
} from "./service";

export type CallHistoryQuery = {
  page?: number;
  limit?: number;

  status?: CallStatus;
  provider?: string;
  direction?: CallDirection;

  agentId?: string;
  revisionId?: string;
  deploymentId?: string;
};

export type CallHistory = {
  calls: Call[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
export class CallHistoryQueryError
  extends Error {
  constructor(
    message: string
  ) {
    super(message);
    this.name =
      "CallHistoryQueryError";
  }
}

export async function listCallHistory(
  organizationId: string,
  query: CallHistoryQuery = {}
): Promise<CallHistory> {
  const page =
  query.page === undefined
    ? DEFAULT_PAGE
    : Number.isInteger(
        query.page
      ) &&
      query.page > 0
      ? query.page
      : (() => {
          throw new CallHistoryQueryError(
            "Page must be a positive integer"
          );
        })();

  const limit =
  query.limit === undefined
    ? DEFAULT_LIMIT
    : Number.isInteger(
        query.limit
      ) &&
      query.limit > 0
      ? Math.min(
          query.limit,
          MAX_LIMIT
        )
      : (() => {
          throw new CallHistoryQueryError(
            "Limit must be a positive integer"
          );
        })();

    if (
    query.status &&
    ![
      "active",
      "completed",
      "failed",
    ].includes(
      query.status
    )
  ) {
    throw new CallHistoryQueryError(
      "Invalid call status"
    );
  }

  if (
    query.direction &&
    ![
      "inbound",
      "outbound",
    ].includes(
      query.direction
    )
  ) {
    throw new CallHistoryQueryError(
      "Invalid call direction"
    );
  }

  const allCalls =
    await listCalls(
      organizationId
    );

  const filteredCalls =
    allCalls.filter((call) => {
      if (
        query.status &&
        call.status !== query.status
      ) {
        return false;
      }

      if (
        query.provider &&
        call.provider !==
          query.provider
      ) {
        return false;
      }

      if (
        query.direction &&
        call.direction !==
          query.direction
      ) {
        return false;
      }

      if (
        query.agentId &&
        call.agentId !==
          query.agentId
      ) {
        return false;
      }

      if (
        query.revisionId &&
        call.revisionId !==
          query.revisionId
      ) {
        return false;
      }

      if (
        query.deploymentId &&
        call.deploymentId !==
          query.deploymentId
      ) {
        return false;
      }

      return true;
    });

  const total =
    filteredCalls.length;

  const totalPages =
    total === 0
      ? 0
      : Math.ceil(
          total / limit
        );

  const offset =
    (page - 1) * limit;

  const calls =
    filteredCalls.slice(
      offset,
      offset + limit
    );

  return {
    calls,
    page,
    limit,
    total,
    totalPages,
  };
}