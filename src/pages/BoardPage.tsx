import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Cog, Play, Plus, Search, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { formatHMS, todayStr, useApp, type Priority, type TaskItem } from '../store/appStore';

export const BoardPage: React.FC = () => {
  const { data, addTask, updateTask, deleteTask, toggleTaskDone, addGroup, startFocus } = useApp();
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [filterMode, setFilterMode] = useState<'today' | 'todayTodo' | 'allTodo'>('today');
  const [search, setSearch] = useState('');
  const [viewType, setViewType] = useState<'kanban' | 'list'>('kanban');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // New task modal / drawer
  const [addingInGroup, setAddingInGroup] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newEstimate, setNewEstimate] = useState(25);
  const [newPriority, setNewPriority] = useState<Priority>('normal');
  const [newSubtasksText, setNewSubtasksText] = useState('');

  // New group
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState('#3b6ea5');

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks.filter((t) => {
      if (filterMode === 'today' && t.date !== selectedDate) return false;
      if (filterMode === 'todayTodo' && (t.date !== selectedDate || t.done)) return false;
      if (filterMode === 'allTodo' && t.done) return false;
      if (q) {
        const grp = data.groups.find((g) => g.id === t.groupId)?.name || '';
        return (
          t.title.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q) ||
          grp.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.tasks, data.groups, filterMode, selectedDate, search]);

  const doneCount = filteredTasks.filter((t) => t.done).length;
  const totalEstMin = filteredTasks.reduce((s, t) => s + t.estimateMinutes, 0);
  const totalActualSec = filteredTasks.reduce((s, t) => s + t.actualSeconds, 0);

  const handleCreateTask = () => {
    if (!newTitle.trim()) return;
    const gid = addingInGroup || data.groups[0]?.id || 'g-study';
    const subtasks = newSubtasksText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title, idx) => ({ id: `sub-${Date.now()}-${idx}`, title, done: false }));

    addTask({
      groupId: gid,
      title: newTitle.trim(),
      note: newNote.trim(),
      priority: newPriority,
      date: selectedDate,
      estimateMinutes: Math.max(5, Math.min(240, newEstimate)),
      done: false,
      subtasks,
    });
    setNewTitle('');
    setNewNote('');
    setNewSubtasksText('');
    setNewEstimate(25);
    setNewPriority('normal');
    setAddingInGroup(null);
  };

  const toggleSubtask = (task: TaskItem, subId: string) => {
    updateTask(task.id, {
      subtasks: task.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)),
    });
  };

  const renderTaskCard = (task: TaskItem) => {
    const expanded = !!expandedIds[task.id];
    const doneSubs = task.subtasks.filter((s) => s.done).length;
    return (
      <div
        key={task.id}
        className="task-card"
        draggable
        onDragStart={() => setDraggingId(task.id)}
        onDragEnd={() => setDraggingId(null)}
        style={{ opacity: task.done ? 0.72 : 1 }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <button
            onClick={() => toggleTaskDone(task.id)}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', marginTop: 2, color: task.done ? '#2b8a78' : '#8da0b2' }}
            title={task.done ? '标记为未完成' : '完成整项任务（+5 齿轮）'}
          >
            {task.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {task.priority === 'urgent' && <span className="tag-urgent">紧急</span>}
              {task.priority === 'important' && <span className="tag-important">重要</span>}
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  color: '#1a3044',
                  textDecoration: task.done ? 'line-through' : 'none',
                }}
              >
                {task.title}
              </span>
            </div>
            {task.note && (
              <div className="hint-text" style={{ fontSize: 12.5, marginTop: 4 }}>
                {task.note}
              </div>
            )}
          </div>
          <button
            className="btn btn-link"
            style={{ padding: 4, minHeight: 24, color: '#94a6b8' }}
            onClick={() => deleteTask(task.id)}
            title="删除任务"
          >
            <Trash2 size={14} />
          </button>
        </div>

        {task.subtasks.length > 0 && (
          <div style={{ marginTop: 7, paddingLeft: 26 }}>
            <button
              className="btn btn-link"
              style={{ padding: '1px 4px', minHeight: 20, fontSize: 12, color: '#5c7388' }}
              onClick={() => setExpandedIds((p) => ({ ...p, [task.id]: !p[task.id] }))}
            >
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />} 子任务 {doneSubs}/{task.subtasks.length}
            </button>
            {expanded && (
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {task.subtasks.map((s) => (
                  <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#42596e', cursor: 'pointer' }}>
                    <input type="checkbox" checked={s.done} onChange={() => toggleSubtask(task, s.id)} />
                    <span style={{ textDecoration: s.done ? 'line-through' : 'none', opacity: s.done ? 0.65 : 1 }}>{s.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingLeft: 26 }}>
          <span className="hint-text" style={{ fontSize: 12 }}>
            估 {task.estimateMinutes} 分 · {task.actualSeconds > 0 ? formatHMS(task.actualSeconds) : '未开始'}
          </span>
          {!task.done && (
            <button
              className="btn"
              style={{ minHeight: 28, padding: '2px 10px', fontSize: 12.5, background: '#edf3f7', borderColor: '#d0dde8' }}
              onClick={() => startFocus(task.id, task.title)}
            >
              <Play size={12} /> 专注
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 style={{ margin: 0, fontSize: 22, color: '#1a3044' }}>任务清单</h1>
          <button className="btn" style={{ minHeight: 32, padding: '4px 12px' }} onClick={() => setSelectedDate(todayStr())}>
            今天
          </button>
          <input
            type="date"
            className="input"
            style={{ height: 32, fontSize: 13 }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" style={{ minHeight: 38, padding: '6px 18px' }} onClick={() => setAddingInGroup(data.groups[0]?.id || 'g-study')}>
          <Plus size={16} /> 新建任务
        </button>
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, background: '#e5ecf2', padding: 3, borderRadius: 10 }}>
          {(
            [
              ['today', '当日'],
              ['todayTodo', '当日待办'],
              ['allTodo', '全部待办'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={`btn btn-pill ${filterMode === id ? 'active' : ''}`}
              style={{ border: 'none', minHeight: 28 }}
              onClick={() => setFilterMode(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 340 }}>
          <Search size={15} color="#7c8d9e" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input
            className="input"
            style={{ width: '100%', paddingLeft: 32, height: 34, fontSize: 13 }}
            placeholder="搜索任务、说明或分组"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className={`btn btn-pill ${viewType === 'kanban' ? 'active' : ''}`} onClick={() => setViewType('kanban')}>
            看板
          </button>
          <button className={`btn btn-pill ${viewType === 'list' ? 'active' : ''}`} onClick={() => setViewType('list')}>
            列表
          </button>
          <button className="btn btn-pill" onClick={() => setShowAddGroup(true)}>
            + 分组
          </button>
        </div>
      </div>

      {/* Progress Summary Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 13, color: '#53677a' }}>
        <strong style={{ color: '#1a3044' }}>
          已完成 {doneCount} / {filteredTasks.length}
        </strong>
        <div style={{ flex: 1, height: 5, background: '#dde5ec', borderRadius: 4, overflow: 'hidden' }}>
          <div
            style={{
              width: `${filteredTasks.length ? (doneCount / filteredTasks.length) * 100 : 0}%`,
              height: '100%',
              background: '#2b8a78',
            }}
          />
        </div>
        <span>
          预计 {Math.floor(totalEstMin / 60)} 小时 {totalEstMin % 60} 分 · 已专注 {formatHMS(totalActualSec)}
        </span>
      </div>

      {/* Kanban or List View */}
      {viewType === 'kanban' ? (
        <div className="board-columns">
          {data.groups.map((grp) => {
            const colTasks = filteredTasks.filter((t) => t.groupId === grp.id);
            return (
              <div
                key={grp.id}
                className="board-col"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId) {
                    updateTask(draggingId, { groupId: grp.id });
                    setDraggingId(null);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: grp.color }} />
                    <strong style={{ color: '#1a3044', fontSize: 14.5 }}>{grp.name}</strong>
                    <span
                      style={{
                        background: '#dde6ee',
                        color: '#435b71',
                        fontSize: 11.5,
                        padding: '1px 7px',
                        borderRadius: 10,
                        fontWeight: 600,
                      }}
                    >
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    className="btn btn-link"
                    style={{ padding: 4, minHeight: 24 }}
                    onClick={() => setAddingInGroup(grp.id)}
                    title={`在 ${grp.name} 添加任务`}
                  >
                    <Plus size={15} />
                  </button>
                </div>

                {colTasks.map(renderTaskCard)}

                <button
                  className="btn btn-link"
                  style={{ width: '100%', justifyContent: 'flex-start', color: grp.color, fontSize: 13 }}
                  onClick={() => setAddingInGroup(grp.id)}
                >
                  + 快速添加
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="panel" style={{ padding: 14 }}>
          {filteredTasks.length === 0 ? (
            <div className="hint-text" style={{ textAlign: 'center', padding: 24 }}>
              当前筛选下没有工单，点击右上角「新建任务」添加一项吧。
            </div>
          ) : (
            filteredTasks.map(renderTaskCard)
          )}
        </div>
      )}

      {/* Footer Banner */}
      <div
        className="panel"
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#fafbfc',
        }}
      >
        <span className="hint-text">拖动任务卡片即可跨分组调整，点击卡片上的「专注」可直接进入计时。</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#8b5b21', fontWeight: 600, fontSize: 13 }}>
          <Cog size={15} /> 每完成一项 +5 齿轮
        </span>
      </div>

      {/* Add Task Modal */}
      {addingInGroup && (
        <div className="modal-backdrop" onClick={() => setAddingInGroup(null)}>
          <div className="modal-card" style={{ maxWidth: 480, padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="panel-heading" style={{ marginBottom: 14 }}>
              新建工单任务
            </h3>
            <div style={{ display: 'grid', gap: 11 }}>
              <input
                className="input"
                placeholder="任务标题（必填）"
                value={newTitle}
                autoFocus
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <textarea
                className="textarea"
                rows={2}
                placeholder="补充说明（选填）"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <div>
                  <div className="hint-text" style={{ fontSize: 12, marginBottom: 4 }}>
                    所属分组
                  </div>
                  <select className="select" style={{ width: '100%' }} value={addingInGroup} onChange={(e) => setAddingInGroup(e.target.value)}>
                    {data.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="hint-text" style={{ fontSize: 12, marginBottom: 4 }}>
                    优先级
                  </div>
                  <select className="select" style={{ width: '100%' }} value={newPriority} onChange={(e) => setNewPriority(e.target.value as Priority)}>
                    <option value="normal">普通</option>
                    <option value="important">重要</option>
                    <option value="urgent">紧急</option>
                  </select>
                </div>
                <div>
                  <div className="hint-text" style={{ fontSize: 12, marginBottom: 4 }}>
                    预计分钟
                  </div>
                  <input
                    className="input"
                    type="number"
                    min={5}
                    max={240}
                    style={{ width: '100%' }}
                    value={newEstimate}
                    onChange={(e) => setNewEstimate(Number(e.target.value) || 25)}
                  />
                </div>
              </div>
              <div>
                <div className="hint-text" style={{ fontSize: 12, marginBottom: 4 }}>
                  子任务步骤（每行一条，开工时每项待办子任务享 +1% 齿轮加成）
                </div>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder={'步骤一...\n步骤二...'}
                  value={newSubtasksText}
                  onChange={(e) => setNewSubtasksText(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button className="btn" onClick={() => setAddingInGroup(null)}>
                  取消
                </button>
                <button className="btn btn-primary" style={{ minHeight: 36 }} onClick={handleCreateTask}>
                  创建任务
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Group Modal */}
      {showAddGroup && (
        <div className="modal-backdrop" onClick={() => setShowAddGroup(false)}>
          <div className="modal-card" style={{ maxWidth: 380, padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="panel-heading" style={{ marginBottom: 12 }}>
              新建任务分组
            </h3>
            <input
              className="input"
              style={{ width: '100%', marginBottom: 12 }}
              placeholder="例如：论文写作 / 复习冲刺"
              value={groupName}
              autoFocus
              onChange={(e) => setGroupName(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              {['#3b6ea5', '#2b8a78', '#b97b32', '#7c569e', '#c04b4b', '#3f7e9c'].map((c) => (
                <button
                  key={c}
                  onClick={() => setGroupColor(c)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: c,
                    border: groupColor === c ? '3px solid #18334c' : '2px solid transparent',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn" onClick={() => setShowAddGroup(false)}>
                取消
              </button>
              <button
                className="btn btn-primary"
                style={{ minHeight: 34 }}
                onClick={() => {
                  addGroup(groupName, groupColor);
                  setGroupName('');
                  setShowAddGroup(false);
                }}
              >
                保存分组
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
