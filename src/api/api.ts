import axios from "axios";
import { getSession } from "../utils/auth";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
});

API.interceptors.request.use((req) => {
  const session = getSession();

  if (session) {
    req.headers.Authorization = `Bearer ${session.token}`;
  } else {
    delete req.headers.Authorization;
  }

  return req;
});

export default API;