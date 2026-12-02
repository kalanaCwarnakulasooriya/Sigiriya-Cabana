export interface AuthenticatedAdmin {
  id: string;
  username: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}
