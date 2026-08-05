  import React, { createContext, useContext, useState, ReactNode } from "react";

  interface AuthContextType {
    token: string | null;
    login: (jwtToken: string) => void;
    logout: () => void;
    isAuthenticated: boolean;
  }

  const AuthContext = createContext<AuthContextType | null>(null);

  export const AuthProvider: React.FC<{ children: ReactNode }> = ({
    children,
  }) => {
    const [token, setToken] = useState<string | null>(
      localStorage.getItem("adminToken"),
    );

    const login = (jwtToken: string) => {
      localStorage.setItem("adminToken", jwtToken);
      setToken(jwtToken);
    };

    const logout = () => {
      localStorage.removeItem("adminToken");
      setToken(null);
    };

    return (
      <AuthContext.Provider
        value={{ token, login, logout, isAuthenticated: !!token }}
      >
        {children}
      </AuthContext.Provider>
    );
  };

  export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
      throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
  };
