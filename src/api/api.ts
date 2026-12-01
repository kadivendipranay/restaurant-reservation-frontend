
import axios from "axios";
import { getSession } from "../utils/auth";

// API environment configuration
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (import.meta.env.DEV
    ? "http://localhost:5000/api"
    : "https://restaurant-reservation-backend-6va5.onrender.com/api");

// Create Axios instance
const API = axios.create({
  baseURL: API_BASE_URL.replace(/\/+$/, ""),
  timeout: 60000,
  headers: {
    Accept: "application/json",
  },
});

// Attach JWT token to authenticated requests
API.interceptors.request.use(
  (config) => {
    const session = getSession();

    if (session?.token) {
      config.headers.Authorization = `Bearer ${session.token}`;
    } else {
      delete config.headers.Authorization;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default API;
