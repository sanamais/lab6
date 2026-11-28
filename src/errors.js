// Помилка API: код стану HTTP + машинний код + повідомлення для людини.
export class ApiError extends Error {
  constructor(status, error, message) {
    super(message);
    this.status = status;
    this.error = error;
  }
}

export function sendError(res, status, error, message) {
  res.status(status).json({ error, message });
}
