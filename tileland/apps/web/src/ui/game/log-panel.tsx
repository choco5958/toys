import { CHAT_MESSAGE_MAX_LENGTH } from '@repo/consts';
import { LogConsole, TextField } from '@repo/ui';
import { useEffect, useRef, useState } from 'react';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

export function LogPanel() {
  const logOpen = useAppStore(state => state.logOpen);
  const chatOpen = useAppStore(state => state.chatOpen);
  const lines = useAppStore(state => state.chatLines);
  const setChatOpen = useAppStore(state => state.setChatOpen);
  const setLogOpen = useAppStore(state => state.setLogOpen);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (chatOpen) inputRef.current?.focus();
  }, [chatOpen]);

  if (!logOpen) return null;

  const closeChat = () => {
    setDraft('');
    setChatOpen(false);
    setLogOpen(false);
    inputRef.current?.blur();
  };

  return (
    <LogConsole
      lines={lines}
      className="absolute left-[24vw] right-[8vw] top-[1.5vh] z-20 h-[40vh]"
      footer={
        chatOpen ? (
          <div className="border-t-2 border-border-dim p-2">
            <TextField
              ref={inputRef}
              data-testid="chat-input"
              placeholder="메시지를 입력하고 Enter"
              maxLength={CHAT_MESSAGE_MAX_LENGTH}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              onBlur={() => {
                if (draft.trim().length === 0) setChatOpen(false);
              }}
              onKeyDown={event => {
                if (event.code === 'Enter' || event.code === 'NumpadEnter') {
                  event.preventDefault();
                  if (event.nativeEvent.isComposing) return;
                  if (sessionController.sendChat(draft)) closeChat();
                } else if (event.code === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  closeChat();
                }
              }}
            />
          </div>
        ) : null
      }
    />
  );
}
