import { test as base, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export { expect };
export const test = base.extend({
  app: async ({ page }, use, testInfo) => {
    const names = new Set();
    const ids = new Set();
    let captureWhitespace = false;
    const gatewayTasks = request => {
      if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/app/stackgateway/demo/fl/kvpl') return [];
      return request.postDataJSON()?.tasks ?? [];
    };
    const captureOwnId = request => {
      for (const task of gatewayTasks(request)) {
        if (task.objectName !== 'ЛицевыеСчета' || task.methodName !== 'обновить') continue;
        const record = task.params?.запись;
        // The UI trims spaces before saving; the armed case owns this page's next update.
        if (!record || !(names.has(record.название) || captureWhitespace)) continue;
        const id = record.$номерЗаписи;
        if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Сохранение тестовой записи: не получен корректный ID для очистки.');
        ids.add(String(id));
      }
    };
    page.on('request', captureOwnId);
    const nameField = page.getByRole('textbox', { name: 'Название района*', exact: true });
    const numberField = page.getByRole('textbox', { name: 'Номер в списке*', exact: true });
    const table = () => page.getByRole('main').getByRole('table');
    const row = name => table().getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
    const dataRows = () => table().locator('tbody tr[id]');
    const rowIds = () => dataRows().evaluateAll(rows => rows.map(r => r.id));
    const ready = async () => {
      await expect(page.getByRole('button', { name: 'Добавить запись', exact: true })).toBeVisible();
      await expect(table()).toBeVisible();
      await expect(table().locator('tr.v-data-table__progress')).not.toBeVisible();
    };
    const navigate = async action => {
      const [response] = await Promise.all([
        page.waitForResponse(r => gatewayTasks(r.request()).some(t => t.objectName === 'ЛицевыеСчета' && t.methodName === 'получить')),
        action()
      ]);
      expect(response.ok(), 'Загрузка основной таблицы адресов').toBe(true);
      await response.finished();
      await ready();
    };
    const home = () => navigate(() => page.goto('/fl/accounts'));
    const reload = () => navigate(() => page.reload());
    const unique = () => {
      const value = `QA_RAYON_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
      names.add(value);
      return value;
    };
    const openCreate = async () => {
      await page.getByRole('button', { name: 'Добавить запись', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Район', exact: true }).click();
      await expect(page.getByText('Район (создание)', { exact: true })).toBeVisible();
      await expect(nameField).toBeVisible();
    };
    const edit = async name => {
      await expect(row(name)).toHaveCount(1);
      await row(name).getByRole('button').click();
      await expect(page.getByText('Район (редактирование)', { exact: true })).toBeVisible();
      await expect(nameField).toHaveValue(name);
    };
    const create = async (name = unique()) => {
      await openCreate();
      const number = await numberField.inputValue();
      await nameField.fill(name);
      await numberField.click();
      await page.getByRole('button', { name: 'Внести', exact: true }).click();
      await expect(nameField).not.toBeVisible();
      await expect(row(name)).toHaveCount(1);
      ids.add(await row(name).getAttribute('id'));
      return { name, number };
    };
    const removePrompt = async target => {
      const clear = page.getByRole('button', { name: 'Снять выделение', exact: true });
      if (await clear.isVisible()) await clear.click();
      await expect(target).toHaveCount(1);
      await target.locator('.v-input--selection-controls__ripple').click();
      await expect(target.getByRole('checkbox', { name: 'select row', exact: true })).toBeChecked();
      await expect(table().getByRole('checkbox', { name: 'select row', checked: true })).toHaveCount(1);
      await page.getByRole('button', { name: 'Удалить выбранные записи', exact: true }).click();
      await expect(page.getByText('Внимание', { exact: true })).toBeVisible();
      await expect(page.getByText(/Вы уверены, что хотите удалить\s*выделенные записи:\s*1\s*\?/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Да', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Нет', exact: true })).toBeVisible();
    };
    const confirmRemoval = async target => {
      await page.getByRole('button', { name: 'Да', exact: true }).click();
      await expect(target).toHaveCount(0, { timeout: 180_000 });
      await expect(page.getByText('Удаление записей', { exact: true })).not.toBeVisible({ timeout: 180_000 });
      await expect(page.getByText('Внимание', { exact: true })).not.toBeVisible();
    };
    await home();
    try {
      await use({
        page, nameField, numberField, table, row, rowIds, ready, home, reload,
        unique, openCreate, create, edit, removePrompt, confirmRemoval,
        trackWhitespace: () => { captureWhitespace = true; }
      });
    } finally {
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('Состояние до очистки', { body: await page.screenshot(), contentType: 'image/png' });
      }
      // Cleanup may branch on existence; assertions in the test remain strict.
      page.off('request', captureOwnId);
      if (names.size || ids.size) {
        await home();
        for (const name of names) {
          const owned = row(name);
          if (await owned.count() === 1) ids.add(await owned.getAttribute('id'));
        }
        for (const id of ids) {
          const owned = table().locator(`tr[id="${id}"]`);
          if (await owned.count() === 1) {
            await removePrompt(owned);
            await confirmRemoval(owned);
          }
        }
        await reload();
        for (const id of ids) await expect(table().locator(`tr[id="${id}"]`)).toHaveCount(0);
        for (const name of names) await expect(row(name)).toHaveCount(0);
        await testInfo.attach('Очистка тестовых данных', {
          body: Buffer.from(JSON.stringify({ ownedIds: [...ids], remaining: 0 })), contentType: 'application/json'
        });
      }
    }
  }
});
