import axios from "axios"
import {redirectUser} from "../authSlice"


let logoutCallback = () => {};  //injection method to stop circular dependency loop for importing store.js ,what this will do is it will pass the reference from main.jsx file
export const injectLogout = (fn) => {
    logoutCallback = fn;
};

const axiosClient =  axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
});


axiosClient.interceptors.response.use(

    (response) => response,

    async (error) => {

        const originalRequest = error.config;

        if (

            error.response?.status === 401 &&

            !originalRequest._retry &&

            (
                error.response.data.code === "ACCESS_TOKEN_MISSING" ||
                error.response.data.code === "TOKEN_EXPIRED"
            )

        ) {

            originalRequest._retry = true;

            try {

               await axios.post( `${import.meta.env.VITE_API_URL}/user/refresh`, {}, {
                    withCredentials: true 
                });
               return axiosClient(originalRequest);
            } catch (refreshError) {

                console.error("Session expired completely. Logging out...");
                logoutCallback();
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);

    }

);

export default axiosClient;

