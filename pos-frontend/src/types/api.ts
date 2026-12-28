/** Body of a successful backend response. */
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** Body sent by the backend's `globalErrorHandler`. */
export interface ApiError {
  status: number;
  message: string;
  /** Empty outside development. */
  errorStack: string;
}
