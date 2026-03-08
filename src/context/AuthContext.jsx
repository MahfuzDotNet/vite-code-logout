import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import * as api from '../lib/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessToken, setAccessToken] = useState(() => {
    return localStorage.getItem('access_token');
  });

  // Save access token to localStorage and state
  const saveAccessToken = useCallback((access) => {
    if (access) {
      localStorage.setItem('access_token', access);
      setAccessToken(access);
    }
  }, []);

  // Clear tokens from localStorage and state
  const clearTokens = useCallback(() => {
    localStorage.removeItem('access_token');
    setAccessToken(null);
    setUser(null);
  }, []);

  // Fetch current user
  const fetchUser = useCallback(async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) {
        setUser(null);
        return null;
      }

      // Try richer profile first
      const profileRes = await fetch("/api/v1/profile/", {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      console.log("AuthContext Profile Response Status:", profileRes.status);
      
      if (profileRes.ok) {
        const userData = await profileRes.json();
        console.log("AuthContext fetched profile data:", userData);
        
        // Ensure name is present for display (fallback to email prefix if necessary)
        const rawName = userData.name || userData.username || (userData.email ? userData.email.split('@')[0] : "Echo User");
        userData.name = rawName;

        // Ensure plan is formatted correctly for display
        if (userData.plan) {
          const rawPlan = (userData.plan || "").toLowerCase();
          if (rawPlan === "guest") {
            userData.plan = "Guest";
          } else {
            // Capitalize first letter (e.g., "pro" -> "Pro")
            let formattedPlan = rawPlan.charAt(0).toUpperCase() + rawPlan.slice(1);
            // Append "Plan" if not present
            if (!formattedPlan.toLowerCase().includes("plan")) {
              formattedPlan += " Plan";
            }
            userData.plan = formattedPlan;
          }
        } else {
          userData.plan = "Free Plan";
        }
        
        // Force state update to trigger re-renders across all components
        setUser({ ...userData });
        return userData;
      }
      
      // Fallback to auth/me
      const meRes = await fetch("/api/v1/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      console.log("AuthContext Me Response Status:", meRes.status);
      
      if (meRes.ok) {
        const meData = await meRes.json();
        console.log("AuthContext fetched me data:", meData);
        
        // Ensure name is present for display (fallback to email prefix if necessary)
        const rawName = meData.name || meData.username || (meData.email ? meData.email.split('@')[0] : "Echo User");
        
        const userData = {
          ...meData,
          name: rawName,
          plan: meData.plan ? (meData.plan.toLowerCase() === 'guest' ? 'Guest' : meData.plan.charAt(0).toUpperCase() + meData.plan.slice(1) + (meData.plan.toLowerCase().includes('plan') ? '' : ' Plan')) : 'Free Plan'
        };
        
        // Force state update to trigger re-renders across all components
        setUser({ ...userData });
        return userData;
      }

      throw new Error('Unauthorized');
    } catch (error) {
      setUser(null);
      return null;
    }
  }, []);

  // Refresh access token using cookie-based refresh
  const refreshAccessToken = useCallback(async () => {
    try {
      // Try to refresh using the backend's cookie-based refresh endpoint
      // The refresh token should be stored in an HttpOnly cookie by the backend
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include', // Important: send cookies
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Token refresh failed');
      }

      const data = await response.json();
      
      // Save new access token if provided
      if (data.access_token) {
        saveAccessToken(data.access_token);
      }
      
      return true;
    } catch (error) {
      console.error('Token refresh failed:', error);
      clearTokens();
      return false;
    }
  }, [clearTokens, saveAccessToken]);

  // Login function
  const login = useCallback(async (email, password, remember = false) => {
    try {
      const response = await api.login({ email, password, remember });
      
      // Handle token-based response
      if (response.access_token) {
        saveAccessToken(response.access_token);
        // Note: refresh_token should be set by backend as HttpOnly cookie
      }
      
      // Always fetch user data after login
      await fetchUser();
      return { success: true };
    } catch (error) {
      console.error('Login error:', error);
      return { 
        success: false, 
        error: error?.body?.detail || error?.message || 'Login failed' 
      };
    }
  }, [saveAccessToken, fetchUser]);

  // Signup function
  const signup = useCallback(async (email, password, username) => {
    try {
      const payload = username 
        ? { email, password, username }
        : { email, password };
      
      const response = await api.signup(payload);
      
      // Handle token-based response
      if (response.access_token) {
        saveAccessToken(response.access_token);
        await fetchUser();
      } else {
        // If no tokens in signup response, try logging in
        await login(email, password);
      }
      
      return { success: true };
    } catch (error) {
      console.error('Signup error:', error);
      return { 
        success: false, 
        error: error?.body?.detail || error?.message || 'Signup failed' 
      };
    }
  }, [saveAccessToken, fetchUser, login]);

  // Logout function
  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      clearTokens();
    }
  }, [clearTokens]);

  // Initialize auth state on mount
  // CRITICAL: Always attempt to fetch user, regardless of local token
  // This ensures cookie-based sessions work correctly on page reload
  useEffect(() => {
    const initAuth = async () => {
      // Always try to fetch user - supports both token and cookie auth
      await fetchUser();
      setLoading(false);
    };

    initAuth();
  }, [fetchUser]);

  // Auto-refresh token before expiration (every 14 minutes if token expires in 15)
  // Only runs if we have an access token (for token-based auth)
  useEffect(() => {
    if (!accessToken) return;

    const interval = setInterval(() => {
      refreshAccessToken();
    }, 14 * 60 * 1000); // 14 minutes

    return () => clearInterval(interval);
  }, [accessToken, refreshAccessToken]);

  const value = {
    user,
    loading,
    accessToken,
    login,
    signup,
    logout,
    refreshAccessToken,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
