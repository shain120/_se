/* The static page uses the same UI as the Node app, with a local task store. */
window.pagesTasks = (path, options = {}) => {
  const key = "se.hw7.tasks";
  const tasks = JSON.parse(localStorage.getItem(key) || "[]");
  if (!options.method) return tasks;
  const data = JSON.parse(options.body || "{}");
  if (options.method === "POST") {
    const title = data.title.trim();
    if (!title || title.length > 100)
      throw new Error("請輸入 1 至 100 字的任務名稱");
    tasks.push({ id: crypto.randomUUID(), title, completed: false });
  } else {
    const index = tasks.findIndex((task) => task.id === path.split("/").pop());
    if (index < 0) throw new Error("找不到這項任務，請重新整理頁面。");
    if (options.method === "DELETE") tasks.splice(index, 1);
    if (options.method === "PATCH") tasks[index].completed = data.completed;
  }
  localStorage.setItem(key, JSON.stringify(tasks));
};
