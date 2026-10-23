export class TaskError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'TaskError';
    this.status = status;
  }
}

export function normalizeTitle(value) {
  if (typeof value !== 'string') throw new TaskError('標題必須是文字');
  const title = value.trim();
  if (!title) throw new TaskError('請輸入任務標題');
  if (title.length > 100) throw new TaskError('任務標題不能超過 100 個字');
  return title;
}

export function createTaskStore() {
  const tasks = new Map();
  let nextId = 1;

  return {
    list() {
      return [...tasks.values()].map(task => ({ ...task }));
    },
    add(title) {
      const task = { id: nextId++, title: normalizeTitle(title), completed: false };
      tasks.set(task.id, task);
      return { ...task };
    },
    setCompleted(id, completed) {
      const task = tasks.get(id);
      if (!task) throw new TaskError('找不到任務', 404);
      if (typeof completed !== 'boolean') throw new TaskError('completed 必須是布林值');
      task.completed = completed;
      return { ...task };
    },
    remove(id) {
      if (!tasks.delete(id)) throw new TaskError('找不到任務', 404);
    }
  };
}
