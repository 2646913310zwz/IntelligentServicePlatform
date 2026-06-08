import { useState, useEffect, useRef } from 'react';
import { getSessions, createSession, deleteSession, getMessages, sendMessageStream, updateSession, deleteMessages } from '../../api/chat';
import { getPromptTemplates } from '../../api/prompt';
import {
  PlusOutlined,
  DeleteOutlined,
  SendOutlined,
  MessageOutlined,
  RobotOutlined,
  LoadingOutlined,
  EditOutlined,
  MoreOutlined,
  WechatOutlined,
  CopyOutlined,
  CheckOutlined,
  StopOutlined,
  CloseOutlined,
  LikeOutlined,
  DislikeOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileMarkdownOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  FileWordOutlined,
  CodeOutlined,
} from '@ant-design/icons';
import {
  Layout,
  Button,
  Input,
  Avatar,
  Typography,
  message,
  Dropdown,
  Badge,
  Tag,
  Modal,
} from 'antd';
import type { ChatSession, Message } from '../../types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const { Sider, Content } = Layout;
const { Text, Title } = Typography;
const { TextArea } = Input;

/** 生成唯一消息 ID */
function generateMsgId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** 代码块组件：带复制按钮 + 横向/纵向滚动 */
function CodeBlock({ children, ...props }: Record<string, unknown> & { children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  const handleCopy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      message.success('已复制');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      message.error('复制失败');
    }
  };

  return (
    <div style={{ position: 'relative', margin: '0.5rem 0' }}>
      <button
        onClick={handleCopy}
        title="复制代码"
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 10px',
          fontSize: 12,
          color: copied ? '#22c55e' : '#d1d5db',
          background: 'rgba(55,65,81,0.8)',
          border: '1px solid rgba(75,85,99,0.6)',
          borderRadius: 6,
          cursor: 'pointer',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => {
          if (!copied) e.currentTarget.style.color = '#fff';
        }}
        onMouseLeave={(e) => {
          if (!copied) e.currentTarget.style.color = '#d1d5db';
        }}
      >
        {copied ? <CheckOutlined /> : <CopyOutlined />}
        {copied ? '已复制' : '复制'}
      </button>
      <pre
        ref={preRef}
        {...(props as Record<string, unknown>)}
        style={{
          overflowX: 'auto',
          overflowY: 'auto',
          maxHeight: '24rem',
          whiteSpace: 'pre',
          wordBreak: 'normal',
          borderRadius: '0.5rem',
          backgroundColor: '#111827',
          color: '#f3f4f6',
          padding: '2.5rem 0.75rem 0.75rem 0.75rem',
        }}
      >
        {children}
      </pre>
    </div>
  );
}

export default function ChatPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [loading, setLoading] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamTextRef = useRef('');
  const abortControllerRef = useRef<AbortController | null>(null);
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [promptTemplates, setPromptTemplates] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    getPromptTemplates().then((res) => setPromptTemplates(res.data ?? [])).catch(() => {});
  }, []);

  const loadSessions = async () => {
    const res = await getSessions();
    setSessions(res.data);
  };

  useEffect(() => {
    const loadSessionsAsync = async () => {
      await loadSessions();
    };
    loadSessionsAsync();
  }, []);

  useEffect(() => {
    if (activeId) {
      getMessages(activeId).then((res) => setMessages(res.data));
    }
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamText]);

  const handleNew = async () => {
    const s = await createSession({ title: '新对话' });
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    setMessages([]);
  };

  const handleDelete = async (id: string) => {
    await deleteSession(id);
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
    setSessions((prev) => prev.filter((s) => s.id !== id));
    message.success('对话已删除');
  };

  const handleSend = async () => {
    if (!input.trim() || !activeId || streaming) return;
    setLoading(true);

    let content = input;

    // 如果选择了 Prompt 模板，先渲染模板
    if (selectedPromptId) {
      try {
        const { default: api } = await import('../../api/client');
        const res = await api.post('/prompt/' + selectedPromptId + '/render', { input: content });
        const rendered = (res.data as { data?: { rendered?: string } })?.data?.rendered;
        if (rendered) content = rendered;
      } catch { /* 渲染失败用原始输入 */ }
    }

    const userMsg: Message = {
      id: generateMsgId(),
      session_id: activeId,
      role: 'user',
      content,
      metadata: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setStreaming(true);
    setStreamText('');
    streamTextRef.current = '';

    let onDoneCalled = false;

    const controller = sendMessageStream(
      activeId,
      userMsg.content,
      (chunk) => {
        setStreamText((prev) => {
          const newText = prev + chunk;
          streamTextRef.current = newText;
          return newText;
        });
      },
      () => {
        if (onDoneCalled) return;
        onDoneCalled = true;
        abortControllerRef.current = null;

        const finalText = streamTextRef.current;
        setStreaming(false);
        setLoading(false);

        if (finalText) {
          const aiMsg: Message = {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            session_id: activeId,
            role: 'assistant',
            content: finalText,
            metadata: {},
            created_at: new Date().toISOString(),
          };
          setMessages((m) => [...m, aiMsg]);
        }
        setStreamText('');
        streamTextRef.current = '';
      },
      (err) => {
        if (onDoneCalled) return;
        onDoneCalled = true;
        abortControllerRef.current = null;

        setStreaming(false);
        setLoading(false);
        message.error('发送失败');
        console.error(err);
      },
    );
    abortControllerRef.current = controller;
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    const partialText = streamTextRef.current;
    if (partialText) {
      const aiMsg: Message = {
        id: generateMsgId(),
        session_id: activeId!,
        role: 'assistant',
        content: partialText,
        metadata: {},
        created_at: new Date().toISOString(),
      };
      setMessages((m) => [...m, aiMsg]);
    }
    setStreamText('');
    streamTextRef.current = '';
    setStreaming(false);
    setLoading(false);
  };

  // 复制消息内容
  const handleCopyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      message.success('已复制');
    } catch {
      message.error('复制失败');
    }
  };

  // 删除消息及之后的所有消息
  const handleDeleteMessage = (msgId: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '将删除该消息及之后的所有对话，此操作不可撤销。',
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        if (!activeId) return;
        try {
          await deleteMessages(activeId, msgId);
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msgId);
            if (idx === -1) return prev;
            const newMessages = prev.slice(0, idx);
            setSessions((sess) =>
              sess.map((s) => (s.id === activeId ? { ...s, message_count: newMessages.length } : s)),
            );
            return newMessages;
          });
          message.success('已删除');
        } catch {
          message.error('删除失败');
        }
      },
    });
  };

  // 编辑后重新发送
  const handleEditResend = async (originalMsgId: string) => {
    if (!editContent.trim() || !activeId) return;
    // 先调用后端删除，再更新前端状态
    try {
      await deleteMessages(activeId, originalMsgId);
    } catch {
      // 后端删除失败也继续前端操作
    }
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === originalMsgId);
      if (idx === -1) return prev;
      const newMessages = prev.slice(0, idx);
      setSessions((sess) =>
        sess.map((s) => (s.id === activeId ? { ...s, message_count: newMessages.length } : s)),
      );
      return newMessages;
    });
    setEditingMsgId(null);
    setEditContent('');

    // 重新发送
    handleReSend(editContent.trim());
  };

  // 重新发送消息
  const handleReSend = async (content: string) => {
    if (!activeId || streaming) return;
    setLoading(true);

    const userMsg: Message = {
      id: generateMsgId(),
      session_id: activeId,
      role: 'user',
      content,
      metadata: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamText('');
    streamTextRef.current = '';

    let onDoneCalled = false;
    const controller = sendMessageStream(
      activeId,
      content,
      (chunk) => {
        setStreamText((prev) => {
          const newText = prev + chunk;
          streamTextRef.current = newText;
          return newText;
        });
      },
      () => {
        if (onDoneCalled) return;
        onDoneCalled = true;
        abortControllerRef.current = null;
        const finalText = streamTextRef.current;
        setStreaming(false);
        setLoading(false);
        if (finalText) {
          const aiMsg: Message = {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            session_id: activeId,
            role: 'assistant',
            content: finalText,
            metadata: {},
            created_at: new Date().toISOString(),
          };
          setMessages((m) => [...m, aiMsg]);
        }
        setStreamText('');
        streamTextRef.current = '';
      },
      (err) => {
        if (onDoneCalled) return;
        onDoneCalled = true;
        abortControllerRef.current = null;
        setStreaming(false);
        setLoading(false);
        message.error('发送失败');
        console.error(err);
      },
    );
    abortControllerRef.current = controller;
  };

  // 导出对话
  const handleExport = async (format: string) => {
    if (!activeId) return;
    const hide = message.loading('正在导出...', 0);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/export/chat/${activeId}?format=${format}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: { detail?: string } };
        throw new Error(err?.error?.detail || '导出失败');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition');
      const filenameMatch = disposition?.match(/filename="?(.+?)"?$/);
      const filename = filenameMatch?.[1]
        ? decodeURIComponent(filenameMatch[1])
        : `export.${format === 'excel' ? 'xlsx' : format === 'word' ? 'docx' : format}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      hide();
      message.success('导出成功');
    } catch (err) {
      hide();
      message.error(err instanceof Error ? err.message : '导出失败');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const activeSession = sessions.find((s) => s.id === activeId);

  return (
    <Layout className="h-[calc(100vh-144px)] bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100">
      {/* 左侧会话列表 */}
      <Sider
        width={300}
        theme="light"
        className="border-r border-gray-100 bg-gray-50/50"
      >
        {/* 头部 */}
        <div className="p-4 border-b border-gray-100 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                <WechatOutlined className="text-white text-sm" />
              </div>
              <Text strong className="text-base">对话列表</Text>
            </div>
            <Badge count={sessions.length} showZero className="!bg-violet-100 !text-violet-600 !border-violet-200" />
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleNew}
            block
            size="middle"
            className="h-10 !bg-gradient-to-r !from-violet-500 !to-purple-600 !border-0 hover:!opacity-90 transition-opacity"
          >
            创建新对话
          </Button>
        </div>

        {/* 会话列表 */}
        <div className="chat-messages-scroll overflow-y-auto h-[calc(100%-120px)] p-2">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <MessageOutlined className="text-3xl mb-3 opacity-50" />
              <Text type="secondary" className="text-sm">暂无对话</Text>
              <Text type="secondary" className="text-xs mt-1">点击上方按钮创建</Text>
            </div>
          ) : (
            <div className="space-y-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`group cursor-pointer px-3 py-3 rounded-xl transition-all duration-200 flex items-center gap-3 ${
                    activeId === s.id
                      ? 'bg-white shadow-sm border border-violet-100'
                      : 'hover:bg-white/80 border border-transparent'
                  }`}
                  onClick={() => setActiveId(s.id)}
                >
                  <Avatar
                    size="small"
                    icon={<MessageOutlined />}
                    className={`flex-shrink-0 ${
                      activeId === s.id
                        ? '!bg-gradient-to-br !from-violet-500 !to-purple-600'
                        : '!bg-gray-200 !text-gray-500'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <Text
                      strong
                      className={`text-sm block truncate ${
                        activeId === s.id ? 'text-violet-700' : 'text-gray-700'
                      }`}
                    >
                      {s.title}
                    </Text>
                    <Text type="secondary" className="text-xs">
                      {s.message_count} 条消息
                    </Text>
                  </div>
                  <Dropdown
                    menu={{
                      items: [
                        {
                          key: 'delete',
                          label: '删除对话',
                          icon: <DeleteOutlined />,
                          danger: true,
                          onClick: () => handleDelete(s.id),
                        },
                      ],
                    }}
                    trigger={['click']}
                    placement="bottomRight"
                  >
                    <Button
                      type="text"
                      size="small"
                      icon={<MoreOutlined />}
                      className="opacity-0 group-hover:opacity-100 transition-opacity !text-gray-400 hover:!text-gray-600"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </Dropdown>
                </div>
              ))}
            </div>
          )}
        </div>
      </Sider>

      {/* 右侧对话区域 */}
      <Layout className="flex flex-col overflow-hidden bg-gray-50/30">
        {activeSession ? (
          <>
            {/* 对话头部 */}
            <div className="px-6 py-4 border-b border-gray-100 bg-white flex-shrink-0 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                  <RobotOutlined className="text-white" />
                </div>
                <div>
                  {renaming ? (
                    <div className="flex items-center gap-2">
                      <Input
                        size="small"
                        value={renameTitle}
                        onChange={(e) => setRenameTitle(e.target.value)}
                        onPressEnter={async () => {
                          if (renameTitle.trim() && activeId) {
                            await updateSession(activeId, { title: renameTitle.trim() });
                            setSessions((prev) => prev.map((s) => s.id === activeId ? { ...s, title: renameTitle.trim() } : s));
                            setRenaming(false);
                          }
                        }}
                        onBlur={async () => {
                          if (renameTitle.trim() && activeId) {
                            await updateSession(activeId, { title: renameTitle.trim() });
                            setSessions((prev) => prev.map((s) => s.id === activeId ? { ...s, title: renameTitle.trim() } : s));
                          }
                          setRenaming(false);
                        }}
                        style={{ width: 200 }}
                        autoFocus
                      />
                    </div>
                  ) : (
                    <Title level={5} className="!mb-0 !text-base">{activeSession.title}</Title>
                  )}
                  <Text type="secondary" className="text-xs">
                    {messages.length} 条消息 · AI 助手
                  </Text>
                </div>
              </div>
              {!renaming && (
                <div className="flex items-center gap-1">
                  <Dropdown
                    menu={{
                      items: [
                        { key: 'pdf', label: 'PDF 文档', icon: <FilePdfOutlined /> },
                        { key: 'markdown', label: 'Markdown', icon: <FileMarkdownOutlined /> },
                        { key: 'word', label: 'Word 文档', icon: <FileWordOutlined /> },
                        { key: 'excel', label: 'Excel 表格', icon: <FileExcelOutlined /> },
                        { key: 'json', label: 'JSON 数据', icon: <CodeOutlined /> },
                        { key: 'txt', label: '纯文本', icon: <FileTextOutlined /> },
                      ],
                      onClick: ({ key }) => handleExport(key),
                    }}
                    trigger={['click']}
                    placement="bottomRight"
                  >
                    <Button
                      type="text"
                      icon={<DownloadOutlined />}
                      className="!text-gray-400 hover:!text-violet-600"
                    >
                      导出
                    </Button>
                  </Dropdown>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    className="!text-gray-400 hover:!text-violet-600"
                    onClick={() => {
                      setRenameTitle(activeSession.title);
                      setRenaming(true);
                    }}
                  >
                    重命名
                  </Button>
                </div>
              )}
            </div>

            {/* 消息区域 */}
            <Content className="flex-1 overflow-y-auto overflow-x-hidden p-6">
              {messages.length === 0 && !streamText ? (
                <div className="flex flex-col items-center justify-center h-full">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 flex items-center justify-center mb-6">
                    <RobotOutlined className="text-3xl text-violet-500" />
                  </div>
                  <Text strong className="text-lg text-gray-700 mb-2">开始新的对话</Text>
                  <Text type="secondary" className="text-sm max-w-md text-center">
                    输入你的问题，AI 助手将为你提供智能回答
                  </Text>
                  <div className="flex gap-3 mt-6">
                    {['帮我写一段代码', '解释一下量子计算', '分析这份数据'].map((tip) => (
                      <Button
                        key={tip}
                        type="default"
                        size="small"
                        className="!rounded-full !border-violet-200 !text-violet-600 hover:!bg-violet-50"
                        onClick={() => {
                          setInput(tip);
                        }}
                      >
                        {tip}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 max-w-4xl mx-auto">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex gap-4 group ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      style={{ marginTop: 40, marginBottom: 40 }}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex-shrink-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
                            <RobotOutlined className="text-white text-sm" />
                          </div>
                        </div>
                      )}
                      {msg.role === 'user' && editingMsgId === msg.id ? (
                        /* 编辑模式 */
                        <div className="max-w-[75%] rounded-2xl rounded-br-md bg-gradient-to-r from-violet-500 to-purple-600 shadow-sm overflow-hidden">
                          <TextArea
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            onPressEnter={(e) => {
                              if (!e.shiftKey) {
                                e.preventDefault();
                                handleEditResend(msg.id);
                              }
                            }}
                            autoSize={{ minRows: 2, maxRows: 8 }}
                            className="!bg-white/10 !text-white !placeholder-white/60 !border-0 !shadow-none focus:!ring-0"
                            style={{ resize: 'none', padding: '12px 16px' }}
                            autoFocus
                          />
                          <div className="flex justify-end gap-2 px-3 pb-3">
                            <Button
                              size="small"
                              icon={<CloseOutlined />}
                              onClick={() => { setEditingMsgId(null); setEditContent(''); }}
                              className="!text-white/60 hover:!text-white !border-white/20"
                              type="text"
                            >
                              取消
                            </Button>
                            <Button
                              size="small"
                              icon={<CheckOutlined />}
                              onClick={() => handleEditResend(msg.id)}
                              disabled={!editContent.trim()}
                              className="!bg-white/20 !text-white hover:!bg-white/30 !border-0"
                            >
                              保存
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative">
                          {msg.role === 'user' && (
                            /* 悬浮操作按钮 */
                            <div className="absolute -top-3 right-0 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 z-10">
                              <Button
                                size="small"
                                icon={<EditOutlined />}
                                onClick={() => { setEditingMsgId(msg.id); setEditContent(msg.content); }}
                                className="!h-7 !w-7 !rounded-lg !p-0 !flex !items-center !justify-center !border-gray-200 !bg-white !text-gray-500 hover:!text-violet-600 hover:!border-violet-300"
                                title="编辑"
                              />
                              <Button
                                size="small"
                                icon={<CopyOutlined />}
                                onClick={() => handleCopyMessage(msg.content)}
                                className="!h-7 !w-7 !rounded-lg !p-0 !flex !items-center !justify-center !border-gray-200 !bg-white !text-gray-500 hover:!text-violet-600 hover:!border-violet-300"
                                title="复制"
                              />
                              <Button
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="!h-7 !w-7 !rounded-lg !p-0 !flex !items-center !justify-center !border-gray-200 !bg-white !text-gray-500 hover:!text-red-500 hover:!border-red-300"
                                title="删除"
                              />
                            </div>
                          )}
                          <div
                            className={`rounded-2xl shadow-sm overflow-hidden ${
                              msg.role === 'user'
                                ? 'max-w-[85%] min-w-[80px] bg-gradient-to-r from-violet-500 to-purple-600 text-white rounded-br-md px-6 py-5'
                                : 'max-w-[75%] bg-white border border-gray-100 text-gray-800 rounded-bl-md px-8 py-5'
                            }`}
                          >
                            {msg.role === 'user' ? (
                              <Text className="text-white text-[15px] leading-7 break-words" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', lineHeight: 1.75 }}>
                                {msg.content}
                              </Text>
                            ) : (
                          <div
                            className="chat-markdown prose prose-sm max-w-none prose-p:my-1.5 prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:p-3 prose-pre:rounded-lg prose-code:text-xs prose-code:bg-violet-50 prose-code:text-violet-700 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-headings:my-2 prose-headings:text-gray-800 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5"
                            style={{ padding: '12px 16px' }}
                          >
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                pre: CodeBlock,
                                code: ({ /* node, */ className, children, ...props }: Record<string, unknown> & { className?: string; children?: React.ReactNode }) => {
                                  const isInline = !className?.includes('language-') && String(children).length < 80;
                                  if (isInline) {
                                    return (
                                      <code
                                        {...props}
                                        style={{
                                          fontSize: '0.75rem',
                                          backgroundColor: '#ede9fe',
                                          color: '#6d28d9',
                                          padding: '0.125rem 0.375rem',
                                          borderRadius: '0.25rem',
                                          wordBreak: 'break-all',
                                        }}
                                      >
                                        {children}
                                      </code>
                                    );
                                  }
                                  return (
                                    <code {...props} style={{ whiteSpace: 'pre', wordBreak: 'normal' }}>
                                      {children}
                                    </code>
                                  );
                                },
                              }}
                            >
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                        </div>
                      )}
                      {/* AI 回复反馈按钮 */}
                      {msg.role === 'assistant' && (
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity" style={{ marginBottom: -12 }}>
                          <Button
                            type="text"
                            size="small"
                            icon={<LikeOutlined />}
                            onClick={() => {
                              import('../../api/eval').then(({ addFeedback }) => {
                                addFeedback({
                                  message_id: msg.id,
                                  session_id: activeId!,
                                  rating: 5,
                                  feedback_type: 'thumbs_up',
                                });
                              }).then(() => message.success('感谢反馈'));
                            }}
                          />
                          <Button
                            type="text"
                            size="small"
                            icon={<DislikeOutlined />}
                            onClick={() => {
                              import('../../api/eval').then(({ addFeedback }) => {
                                addFeedback({
                                  message_id: msg.id,
                                  session_id: activeId!,
                                  rating: 1,
                                  feedback_type: 'thumbs_down',
                                });
                              }).then(() => message.success('感谢反馈'));
                            }}
                          />
                        </div>
                      )}
                      {msg.role === 'user' && (
                        <div className="flex-shrink-0">
                          <Avatar
                            size="large"
                            className="!bg-gradient-to-br !from-blue-500 !to-cyan-500 shadow-sm"
                          >
                            {msg.content?.charAt(0)?.toUpperCase()}
                          </Avatar>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* AI 正在思考 loading */}
                  {loading && !streamText && (
                    <div className="flex gap-4" style={{ marginTop: 40, marginBottom: 40 }}>
                      <div className="flex-shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
                          <RobotOutlined className="text-white text-sm" />
                        </div>
                      </div>
                      <div className="max-w-[75%] rounded-2xl rounded-bl-md bg-white border border-gray-100 shadow-sm px-8 py-5 flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <Text type="secondary" className="text-sm">AI 正在思考...</Text>
                      </div>
                    </div>
                  )}

                  {streamText && (
                    <div className="flex gap-4">
                      <div className="flex-shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
                          <RobotOutlined className="text-white text-sm" />
                        </div>
                      </div>
                      <div className="max-w-[75%] rounded-2xl rounded-bl-md bg-white border border-gray-100 shadow-sm overflow-hidden">
                        <div className="chat-markdown prose prose-sm max-w-none prose-p:my-1.5 prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:p-3 prose-pre:rounded-lg prose-code:text-xs prose-code:bg-violet-50 prose-code:text-violet-700 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-headings:my-2 prose-headings:text-gray-800 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 !px-6 !py-4">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              pre: CodeBlock,
                              code: ({ /* node, */ className, children, ...props }: Record<string, unknown> & { className?: string; children?: React.ReactNode }) => {
                                const isInline = !className?.includes('language-') && String(children).length < 80;
                                if (isInline) {
                                  return (
                                    <code
                                      {...props as Record<string, unknown>}
                                      style={{
                                        fontSize: '0.75rem',
                                        backgroundColor: '#ede9fe',
                                        color: '#6d28d9',
                                        padding: '0.125rem 0.375rem',
                                        borderRadius: '0.25rem',
                                        wordBreak: 'break-all',
                                      }}
                                    >
                                      {children}
                                    </code>
                                  );
                                }
                                return (
                                  <code {...props as Record<string, unknown>} style={{ whiteSpace: 'pre', wordBreak: 'normal' }}>
                                    {children}
                                  </code>
                                );
                              },
                            }}
                          >
                            {streamText}
                          </ReactMarkdown>
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-gray-100">
                          <LoadingOutlined className="text-violet-500" />
                          <Text type="secondary" className="text-xs">AI 正在思考...</Text>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </Content>

            {/* 输入框区域 */}
            <div className="p-4 border-t border-gray-100 bg-white flex-shrink-0">
              <div className="max-w-4xl mx-auto">
                {/* Prompt 模板选择器 */}
                {promptTemplates.length > 0 && (
                  <div className="flex items-center gap-2 mb-2">
                    <Text type="secondary" className="text-xs whitespace-nowrap">模板:</Text>
                    <select
                      value={selectedPromptId ?? ''}
                      onChange={(e) => setSelectedPromptId(e.target.value || null)}
                      className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-600 outline-none focus:border-violet-300"
                    >
                      <option value="">不使用模板</option>
                      {promptTemplates.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    {selectedPromptId && (
                      <Tag color="violet" className="text-xs">已启用</Tag>
                    )}
                  </div>
                )}
                <div className="flex gap-3 items-end bg-gray-50 rounded-2xl p-2 border border-gray-200 focus-within:border-violet-300 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
                  <TextArea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
                    disabled={streaming}
                    autoSize={{ minRows: 1, maxRows: 6 }}
                    className="flex-1 !bg-transparent !border-0 !shadow-none focus:!ring-0 !px-3 !py-2"
                  />
                  {streaming ? (
                    <Button
                      type="primary"
                      danger
                      icon={<StopOutlined />}
                      onClick={handleStop}
                      className="!w-10 !h-10 !rounded-xl flex items-center justify-center !p-0"
                    />
                  ) : (
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      onClick={handleSend}
                      disabled={!input.trim() || loading}
                      loading={loading}
                      className="!w-10 !h-10 !rounded-xl !bg-gradient-to-r !from-violet-500 !to-purple-600 !border-0 hover:!opacity-90 transition-opacity flex items-center justify-center !p-0"
                    />
                  )}
                </div>
                <Text type="secondary" className="text-xs mt-2 text-center block">
                  AI 生成的内容仅供参考，请自行核实重要信息
                </Text>
              </div>
            </div>
          </>
        ) : (
          /* 空状态 */
          <Content className="flex items-center justify-center bg-gray-50/30">
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-violet-100 to-purple-100 flex items-center justify-center mb-6 shadow-sm">
                <RobotOutlined className="text-4xl text-violet-500" />
              </div>
              <Title level={4} className="!mb-3 !text-gray-700">智能对话助手</Title>
              <Text type="secondary" className="text-sm mb-8 leading-relaxed whitespace-nowrap">
                基于大语言模型，支持知识库问答、代码生成、数据分析等场景
              </Text>
              <Button
                type="primary"
                size="large"
                icon={<PlusOutlined />}
                onClick={handleNew}
                className="!h-11 !px-8 !rounded-xl !bg-gradient-to-r !from-violet-500 !to-purple-600 !border-0 hover:!opacity-90 transition-opacity !shadow-lg !shadow-violet-200"
              >
                开始新对话
              </Button>
              <div className="flex gap-6 mt-10 text-gray-400">
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center">
                    <MessageOutlined className="text-violet-500" />
                  </div>
                  <Text className="text-xs">智能问答</Text>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <RobotOutlined className="text-blue-500" />
                  </div>
                  <Text className="text-xs">Agent 自动化</Text>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <EditOutlined className="text-green-500" />
                  </div>
                  <Text className="text-xs">代码生成</Text>
                </div>
              </div>
            </div>
          </Content>
        )}
      </Layout>
    </Layout>
  );
}
