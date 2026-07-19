import { io } from 'socket.io-client';

let socket;

export const getSocket = () => {
    console.log(import.meta.env.VITE_API_URL);
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL, {
      withCredentials: true,
      autoConnect: false,
    });
  }
  return socket;
};