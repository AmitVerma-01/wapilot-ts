import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to check if user is authenticated
 */
export const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session || !req.session.userId) {
    res.status(401).json({ 
      message: 'Authentication required', 
      redirect: '/login' 
    });
    return;
  }
  next();
};

/**
 * Middleware to check if user has admin role
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session || !req.session.userId) {
    res.status(401).json({ 
      message: 'Authentication required', 
      redirect: '/login' 
    });
    return;
  }

  if (req.session.userRole !== 'admin') {
    res.status(403).json({ 
      message: 'Admin access required' 
    });
    return;
  }

  next();
};

/**
 * Middleware to check if user has specific role
 */
export const requireRole = (role: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.session || !req.session.userId) {
      res.status(401).json({ 
        message: 'Authentication required', 
        redirect: '/login' 
      });
      return;
    }

    if (req.session.userRole !== role) {
      res.status(403).json({ 
        message: `${role} access required` 
      });
      return;
    }

    next();
  };
};
