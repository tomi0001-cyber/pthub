import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest, getApiUrl } from "@/lib/query-client";

type UserType = "trainer" | "client" | null;

interface AuthState {
  isAuthenticated: boolean;
  userType: UserType;
  userId: string | null;
  token: string | null;
  trainerData: TrainerData | null;
  clientData: ClientData | null;
}

interface TrainerData {
  id: string;
  email: string;
  name: string;
  studioName?: string;
  logoUrl?: string;
  primaryColor: string;
}

interface ClientData {
  id: string;
  name: string;
  trainerId: string;
  trainerName?: string;
  trainerLogo?: string;
  trainerColor: string;
}

interface AuthContextType extends AuthState {
  loginTrainer: (email: string, password: string) => Promise<void>;
  registerTrainer: (email: string, password: string, name: string) => Promise<void>;
  loginClient: (accessCode: string) => Promise<void>;
  logout: () => Promise<void>;
  updateTrainerData: (data: Partial<TrainerData>) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = "@trainerhub_auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    userType: null,
    userId: null,
    token: null,
    trainerData: null,
    clientData: null,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setState(parsed);
      }
    } catch (error) {
      console.error("Failed to load auth:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveAuth = async (newState: AuthState) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
      setState(newState);
    } catch (error) {
      console.error("Failed to save auth:", error);
    }
  };

  const loginTrainer = async (email: string, password: string) => {
    const response = await apiRequest("POST", "/api/trainers/login", { email, password });
    const data = await response.json();
    
    const newState: AuthState = {
      isAuthenticated: true,
      userType: "trainer",
      userId: data.trainer.id,
      token: data.token,
      trainerData: {
        id: data.trainer.id,
        email: data.trainer.email,
        name: data.trainer.name,
        studioName: data.trainer.studioName,
        logoUrl: data.trainer.logoUrl,
        primaryColor: data.trainer.primaryColor || "#E63946",
      },
      clientData: null,
    };
    
    await saveAuth(newState);
  };

  const registerTrainer = async (email: string, password: string, name: string) => {
    const response = await apiRequest("POST", "/api/trainers/register", { email, password, name });
    const data = await response.json();
    
    const newState: AuthState = {
      isAuthenticated: true,
      userType: "trainer",
      userId: data.trainer.id,
      token: data.token,
      trainerData: {
        id: data.trainer.id,
        email: data.trainer.email,
        name: data.trainer.name,
        studioName: data.trainer.studioName,
        logoUrl: data.trainer.logoUrl,
        primaryColor: data.trainer.primaryColor || "#E63946",
      },
      clientData: null,
    };
    
    await saveAuth(newState);
  };

  const loginClient = async (accessCode: string) => {
    const response = await apiRequest("POST", "/api/clients/login", { accessCode });
    const data = await response.json();
    
    const newState: AuthState = {
      isAuthenticated: true,
      userType: "client",
      userId: data.client.id,
      token: data.token,
      trainerData: null,
      clientData: {
        id: data.client.id,
        name: data.client.name,
        trainerId: data.client.trainerId,
        trainerName: data.trainer?.name,
        trainerLogo: data.trainer?.logoUrl,
        trainerColor: data.trainer?.primaryColor || "#E63946",
      },
    };
    
    await saveAuth(newState);
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      setState({
        isAuthenticated: false,
        userType: null,
        userId: null,
        token: null,
        trainerData: null,
        clientData: null,
      });
    } catch (error) {
      console.error("Failed to logout:", error);
    }
  };

  const updateTrainerData = (data: Partial<TrainerData>) => {
    if (state.trainerData) {
      const newState = {
        ...state,
        trainerData: { ...state.trainerData, ...data },
      };
      saveAuth(newState);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        loginTrainer,
        registerTrainer,
        loginClient,
        logout,
        updateTrainerData,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
