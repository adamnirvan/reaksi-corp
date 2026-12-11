"use client";
import { createContext, useContext } from "react";
import type { User } from "./api";

export const UserContext = createContext<User | undefined>(undefined);
export const useUser = () => useContext(UserContext);
