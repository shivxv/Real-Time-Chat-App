import React from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import '../styles/Message.css';

dayjs.extend(relativeTime);

const Message = ({ message, isOwnMessage }) => {
  return (
    <div className={`message ${isOwnMessage ? 'own' : 'other'}`}>
      <div className="message-bubble">
        <p className="message-text">{message.content}</p>
        <span className="message-time">
          {dayjs(message.timestamp).format('HH:mm')}
        </span>
      </div>
      {!isOwnMessage && <p className="message-sender">{message.senderName}</p>}
    </div>
  );
};

export default Message;
