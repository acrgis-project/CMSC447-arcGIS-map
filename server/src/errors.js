// Only errors with an explicit status have messages safe to show in the app.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
