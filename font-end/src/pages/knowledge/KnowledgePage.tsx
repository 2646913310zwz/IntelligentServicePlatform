import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getKnowledgeBases,
  createKnowledgeBase,
  updateKnowledgeBase,
  deleteKnowledgeBase,
  uploadDocument,
  askKnowledgeBaseStream,
} from "../../api/knowledge";
import {
  Card,
  Button,
  Input,
  Modal,
  message,
  Empty,
  Spin,
  Tag,
  Tooltip,
  Popconfirm,
  Upload as AntUpload,
  Divider,
  Typography,
} from "antd";
import ErrorDisplay from "../../components/common/ErrorDisplay";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UploadOutlined,
  SearchOutlined,
  BookOutlined,
  FileTextOutlined,
  RobotOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons";
import type { KnowledgeBase } from "../../types";

const { Text, Title, Paragraph } = Typography;
const { TextArea } = Input;

export default function KnowledgePage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editingKbId, setEditingKbId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [selectedKb, setSelectedKb] = useState<KnowledgeBase | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<{ content: string; score: number }[]>(
    [],
  );
  const [searching, setSearching] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [kbPage, setKbPage] = useState(1);

  const { data: kbs, isLoading, error, refetch } = useQuery({
    queryKey: ["knowledge-bases"],
    queryFn: () => getKnowledgeBases(kbPage, 20),
  });

  const createKb = useMutation({
    mutationFn: () =>
      editingKbId
        ? updateKnowledgeBase(editingKbId, { name: newName, description: newDesc })
        : createKnowledgeBase({ name: newName, description: newDesc }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge-bases"] });
      setShowCreate(false);
      setEditingKbId(null);
      setNewName("");
      setNewDesc("");
      message.success(editingKbId ? "知识库更新成功" : "知识库创建成功");
    },
    onError: () => {
      message.error(editingKbId ? "知识库更新失败" : "知识库创建失败");
    },
  });

  const deleteKb = useMutation({
    mutationFn: deleteKnowledgeBase,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["knowledge-bases"] });
      if (selectedKb) {
        setSelectedKb(null);
      }
      message.success("知识库已删除");
    },
    onError: () => {
      message.error("知识库删除失败");
    },
  });

  const handleUpload = async (kbId: string, file: File) => {
    try {
      await uploadDocument(kbId, file);
      queryClient.invalidateQueries({ queryKey: ["knowledge-bases"] });
      message.success("文档上传成功");
    } catch {
      message.error("文档上传失败");
    }
    return false;
  };

  const handleAsk = () => {
    if (!question.trim() || !selectedKb) return;
    setSearching(true);
    setAnswer("");
    setSources([]);

    askKnowledgeBaseStream(
      selectedKb.id,
      question,
      5,
      (chunk) => setAnswer((prev) => prev + chunk),
      (srcs) => setSources(srcs as { content: string; score: number }[]),
      () => setSearching(false),
      () => {
        setSearching(false);
        message.error("请求失败");
      },
    );
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">
            知识库管理
          </Title>
          <Text type="secondary">管理和检索您的知识库文档</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setShowCreate(true)}
          size="large"
        >
          创建知识库
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Spin size="large" description="加载知识库中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载知识库失败" />
      ) : (

      <div className="flex gap-6 h-[calc(100vh-280px)]">
        {/* Left sidebar - Knowledge base list */}
        <div className="w-80 flex-shrink-0">
          <Card
            className="h-full"
            styles={{
              body: { padding: "12px", height: "100%", overflow: "auto" },
            }}
          >
            <Input.Search
              placeholder="搜索知识库..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              size="small"
              className="mb-2"
            />
            <div className="flex justify-between items-center mb-2">
              <Text type="secondary" className="text-xs">
                {kbs?.pagination?.total ?? 0} 个知识库
              </Text>
              {(kbs?.pagination?.total_pages ?? 0) > 1 && (
                <div className="flex gap-1">
                  <Button size="small" disabled={kbPage <= 1} onClick={() => setKbPage((p) => p - 1)}>&lt;</Button>
                  <Text className="text-xs">{kbPage}/{kbs.pagination!.total_pages}</Text>
                  <Button size="small" disabled={kbPage >= (kbs.pagination?.total_pages ?? 1)} onClick={() => setKbPage((p) => p + 1)}>&gt;</Button>
                </div>
              )}
            </div>
            <div className="space-y-3">
              {(kbs?.data ?? []).filter((kb) => !searchText || kb.name.toLowerCase().includes(searchText.toLowerCase())).map((kb) => (
                <Card
                  key={kb.id}
                  hoverable
                  className={`cursor-pointer transition-all ${
                    selectedKb?.id === kb.id
                      ? "border-primary-500 bg-primary-50"
                      : "border-gray-200"
                  }`}
                  onClick={() => setSelectedKb(kb)}
                  size="small"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
                        <BookOutlined className="text-primary-600 text-lg" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Text strong className="block truncate">
                          {kb.name}
                        </Text>
                        <div className="flex items-center gap-2 mt-1">
                          <Tag
                            color={kb.status === "ready" ? "green" : "orange"}
                          >
                            {kb.status === "ready" ? "就绪" : "处理中"}
                          </Tag>
                          <Text type="secondary" className="text-xs">
                            {kb.document_count || 0} 个文档
                          </Text>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                      <Tooltip title="编辑">
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingKbId(kb.id);
                            setNewName(kb.name);
                            setNewDesc(kb.description || '');
                            setShowCreate(true);
                          }}
                        />
                      </Tooltip>
                      <Tooltip title="上传文档">
                        <AntUpload
                          accept=".pdf,.docx,.txt,.xlsx"
                          showUploadList={false}
                          beforeUpload={(file) => handleUpload(kb.id, file)}
                        >
                          <Button
                            type="text"
                            size="small"
                            icon={<UploadOutlined />}
                          />
                        </AntUpload>
                      </Tooltip>
                      <Popconfirm
                        title="确定删除此知识库？"
                        description="删除后无法恢复"
                        onConfirm={(e) => {
                          e?.stopPropagation();
                          deleteKb.mutate(kb.id);
                        }}
                      >
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<DeleteOutlined />}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </Popconfirm>
                    </div>
                  </div>
                </Card>
              ))}

              {(!kbs?.data || kbs.data.length === 0) && (
                <Empty
                  description="暂无知识库"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  className="py-8"
                />
              )}
            </div>
          </Card>
        </div>

        {/* Right content - Q&A area */}
        <div className="flex-1">
          {selectedKb ? (
            <Card
              className="h-full"
              styles={{ body: { height: "100%", overflow: "auto" } }}
            >
              <div className="mb-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary-100 flex items-center justify-center">
                    <BookOutlined className="text-primary-600 text-2xl" />
                  </div>
                  <div>
                    <Title level={4} className="!m-0">
                      {selectedKb.name}
                    </Title>
                    <Text type="secondary">
                      {selectedKb.description || "暂无描述"}
                    </Text>
                  </div>
                </div>

                <Divider className="my-4" />

                <div className="flex gap-3 mb-6">
                  <Input
                    size="large"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onPressEnter={handleAsk}
                    placeholder="基于知识库提问..."
                    disabled={searching}
                    prefix={<SearchOutlined />}
                    allowClear
                    className="flex-1"
                  />
                  <Button
                    type="primary"
                    size="large"
                    icon={<SearchOutlined />}
                    onClick={handleAsk}
                    disabled={searching || !question.trim()}
                    loading={searching}
                  >
                    提问
                  </Button>
                </div>

                {sources.length > 0 && (
                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-3">
                      <FileTextOutlined className="text-primary-600" />
                      <Text strong>参考来源</Text>
                      <Tag color="blue">{sources.length} 个来源</Tag>
                    </div>
                    <div className="space-y-2">
                      {sources.map((s, i) => (
                        <Card
                          key={i}
                          size="small"
                          className="bg-gray-50 border-l-4 border-l-primary-500"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <Paragraph
                              ellipsis={{
                                rows: 2,
                                expandable: true,
                                symbol: "展开",
                              }}
                              className="mb-0 text-sm text-gray-600"
                            >
                              {s.content}
                            </Paragraph>
                            <Tag color="geekblue">
                              相关度: {(s.score * 100).toFixed(1)}%
                            </Tag>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {(answer || searching) && (
                  <Card className="bg-gradient-to-br from-primary-50 to-purple-50 border-primary-200">
                    <div className="flex items-center gap-2 mb-3">
                      <RobotOutlined className="text-primary-600 text-xl" />
                      <Text strong>AI 回答</Text>
                      {searching && <Spin size="small" className="ml-2" />}
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed">
                      {answer || "思考中..."}
                    </div>
                  </Card>
                )}

                {!answer && !searching && sources.length === 0 && (
                  <Empty
                    description="输入问题开始基于知识库提问"
                    className="py-12"
                  >
                    <Button
                      type="link"
                      icon={<QuestionCircleOutlined />}
                      onClick={() => setQuestion("这个知识库包含什么内容？")}
                    >
                      试试示例问题
                    </Button>
                  </Empty>
                )}
              </div>
            </Card>
          ) : (
            <Card className="h-full flex items-center justify-center">
              <Empty
                description="选择一个知识库或创建新知识库"
                className="py-20"
              >
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setShowCreate(true)}
                >
                  创建知识库
                </Button>
              </Empty>
            </Card>
          )}
        </div>
      </div>
      )}

      {/* Create / Edit knowledge base modal */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <BookOutlined className="text-primary-600" />
            <span>{editingKbId ? "编辑知识库" : "创建知识库"}</span>
          </div>
        }
        open={showCreate}
        onCancel={() => { setShowCreate(false); setEditingKbId(null); }}
        onOk={() => createKb.mutate()}
        okText={editingKbId ? "更新" : "创建"}
        cancelText="取消"
        okButtonProps={{ disabled: !newName.trim() }}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <div className="space-y-4 py-4">
          <div>
            <div className="mb-2">
              <Text strong>知识库名称</Text>
              <span className="text-red-500 ml-1">*</span>
            </div>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="请输入知识库名称"
              allowClear
            />
          </div>
          <div>
            <div className="mb-2">
              <Text strong>描述</Text>
              <Text type="secondary" className="ml-2">
                （可选）
              </Text>
            </div>
            <TextArea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="请输入知识库描述"
              rows={4}
              allowClear
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
