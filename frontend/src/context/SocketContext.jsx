import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import { getAccessToken } from '../utils/api.js';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const token = getAccessToken();
    
    // Connect to server socket
    const socketInstance = io('/', {
      auth: { token: `Bearer ${token}` },
    });

    setSocket(socketInstance);

    const handleIncomingEvent = (event, data) => {
      console.log(`Socket received: ${event}`, data);
      
      const newNotification = {
        id: Math.random().toString(36).substring(2, 9),
        type: event,
        message: data.message || 'New live update received!',
        data,
        timestamp: new Date(),
        unread: true,
      };

      setNotifications((prev) => [newNotification, ...prev]);

      // Simple browser notification if permission is granted
      if (Notification.permission === 'granted') {
        new Notification('GigShield Update', {
          body: data.message,
        });
      }
    };

    // Register event listeners
    const events = [
      'contract_proposed',
      'contract_accepted',
      'contract_rejected',
      'contract_cancelled',
      'milestone_submitted',
      'milestone_approved',
      'milestone_rejected',
      'deliverable_uploaded',
      'deliverable_approved',
      'deliverable_rejected',
      'dispute_created',
      'juror_assigned',
      'vote_completed',
      'dispute_resolved',
    ];

    events.forEach((eventName) => {
      socketInstance.on(eventName, (data) => handleIncomingEvent(eventName, data));
    });

    // Request notification permission
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }

    return () => {
      socketInstance.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        markAllAsRead,
        clearNotifications,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
