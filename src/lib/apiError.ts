// Throw from a route handler to answer with this status and message. The
// message is sent to the browser; `cause` is only logged.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ApiError";
  }
}
