
import axios from "axios";
import useAuthStore from "../store/Store";

// export const BASE_URL = "http://142.93.210.247:2020/file-management/api/";
  // export const BASE_URL = "http://142.93.210.247:2020/file-management/api/";
  //export const BASE_URL= "http://192.168.3.143:2020/file-management/api/";
  // export const BASE_URL= "http://150.241.245.165:2020/file-management/api/";
export const BASE_URL= "http://192.168.3.170:2020/file-management/api/";

const api = axios.create({
  baseURL:BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials:true,
});

api.interceptors.request.use(
    
  (config) => {
    const token = useAuthStore.getState().token || sessionStorage.getItem("token");
    
    if (token) {
        
      config.headers.Authorization = `Bearer ${token}`;
      // console.log("Authorization Token in Request:", token);
    } else {
      console.warn("No Authorization token found!");
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().clearToken();
      sessionStorage.removeItem("token"); 
      window.location.href = "/login"; 
    }
    return Promise.reject(error);
  }
);

export default api;
