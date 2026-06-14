import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { initSocket, getSocket, disconnectSocket } from '../sockets/socket';
import Message from './Message';
import { FiSend, FiLogOut } from 'react-icons/fi';
import '../styles/ChatRoom.css';

const ChatRoom = () => {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    const socket = initSocket(token);

    socket.on('receiveMessage', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('userJoined', (data) => {
      setUsers(data.users);
      toast.info(`${data.user.username} joined the chat`);
    });

    socket.on('userLeft', (data) => {
      setUsers(data.users);
      toast.info(`${data.user.username} left the chat`);
    });

    socket.on('loadMessages', (data) => {
      setMessages(data);
    });

    socket.emit('getUserList');

    return () => {
      socket.off('receiveMessage');
      socket.off('userJoined');
      socket.off('userLeft');
      socket.off('loadMessages');
    };
  }, [token, navigate]);

  const handleSendMessage = (e) => {
    e.preventDefault();

    if (!inputValue.trim()) {
      toast.warning('Message cannot be empty');
      return;
    }

    setLoading(true);
    const socket = getSocket();

    if (socket) {
      socket.emit(
        'sendMessage',
        {
          content: inputValue.trim(),
          timestamp: new Date(),
        },
        (response) => {
          if (response.success) {
            setInputValue('');
          } else {
            toast.error('Failed to send message');
          }
          setLoading(false);
        }
      );
    }
  };

  const handleLogout = () => {
    disconnectSocket();
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <div className="chatroom-container">
      <div className="chatroom-header">
        <h1>Chat Room</h1>
        <button onClick={handleLogout} className="logout-btn">
          <FiLogOut /> Logout
        </button>
      </div>

      <div className="chatroom-content">
        <div className="messages-container">
          <div className="messages-list">
            {messages.length === 0 ? (
              <div className="no-messages">No messages yet. Start a conversation!</div>
            ) : (
              messages.map((msg, index) => (
                <Message
                  key={index}
                  message={msg}
                  isOwnMessage={msg.senderId === user?.userId || msg.senderId === user?.sub}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="users-sidebar">
          <h2>Users Online</h2>
          <div className="users-list">
            {users.length === 0 ? (
              <p className="no-users">No users online</p>
            ) : (
              users.map((u) => (
                <div key={u.id} className="user-item">
                  <span className="user-status"></span>
                  {u.username}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSendMessage} className="message-input-form">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type a message..."
          disabled={loading}
          className="message-input"
        />
        <button type="submit" disabled={loading} className="send-btn">
          <FiSend /> {loading ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  );
};

export default ChatRoom;
