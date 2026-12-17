const form = document.querySelector('#task-form');
const titleInput = document.querySelector('#title');
const list = document.querySelector('#tasks');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const message = document.querySelector('#message');

async function api(path, options) {
  if (window.pagesTasks) return window.pagesTasks(path, options);
  const response = await fetch(path, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '請求失敗');
  return data;
}

function showError(error) {
  message.textContent = error.message;
  message.hidden = false;
}

async function render() {
  const tasks = await api('/api/tasks');
  list.replaceChildren();
  for (const task of tasks) {
    const item = document.createElement('li');
    if (task.completed) item.classList.add('completed');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', `完成 ${task.title}`);
    checkbox.addEventListener('change', async () => {
      try {
        await api(`/api/tasks/${task.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ completed: checkbox.checked }) });
        await render();
      } catch (error) { showError(error); checkbox.checked = !checkbox.checked; }
    });
    const text = document.createElement('span');
    text.className = 'task-title';
    text.textContent = task.title;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete';
    remove.textContent = '刪除';
    remove.setAttribute('aria-label', `刪除 ${task.title}`);
    remove.addEventListener('click', async () => {
      try { await api(`/api/tasks/${task.id}`, { method: 'DELETE' }); await render(); }
      catch (error) { showError(error); }
    });
    item.append(checkbox, text, remove);
    list.append(item);
  }
  count.textContent = `${tasks.filter(task => task.completed).length} / ${tasks.length} 已完成`;
  empty.hidden = tasks.length > 0;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  message.hidden = true;
  try {
    await api('/api/tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: titleInput.value }) });
    titleInput.value = '';
    await render();
    titleInput.focus();
  } catch (error) { showError(error); }
});

render().catch(showError);
