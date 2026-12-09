// src/components/tools/panels/RecipesPanel.tsx
import { useState } from 'react';
import {
  TRENDING_RECIPES,
  loadSavedRecipes,
  saveRecipe,
  deleteRecipe,
  applyRecipeToState,
  type Recipe,
} from '../../../lib/engine/recipes';
import type { PanelProps } from '../registry';

export default function RecipesPanel({ state, patch, begin, end }: PanelProps) {
  const [saved, setSaved] = useState<Recipe[]>(() => loadSavedRecipes());
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');

  const apply = (recipe: Recipe) => {
    begin();
    patch(applyRecipeToState(state, recipe));
    end();
    setMsg(`Đã áp dụng công thức “${recipe.name}”.`);
  };

  const saveCurrent = () => {
    saveRecipe(name || 'Công thức của tôi', state);
    setSaved(loadSavedRecipes());
    setMsg('Đã lưu.');
  };

  const removeSaved = (recipe: Recipe) => {
    deleteRecipe(recipe.id);
    setSaved(loadSavedRecipes());
  };

  return (
    <section className="space-y-3">
      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Công thức nổi bật
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {TRENDING_RECIPES.slice(0, 8).map((recipe) => (
          <button
            key={recipe.name}
            type="button"
            className="rounded-xl bg-pink-50 px-3 py-2 text-left"
            onClick={() => apply(recipe)}
          >
            <span className="block text-[11px] font-semibold text-pink-600">
              {recipe.name}
            </span>
            <span className="block text-[10px] text-text-dark/60">{recipe.desc}</span>
          </button>
        ))}
      </div>

      <h3 className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-text-dark/70">
        Công thức của tôi
      </h3>
      <div className="flex gap-2">
        <input
          className="field min-w-0 flex-1"
          type="text"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          placeholder="Tên công thức"
        />
        <button
          type="button"
          className="rounded-full bg-pink-500 px-3 py-1.5 text-[11px] font-semibold text-white"
          onClick={saveCurrent}
        >
          Lưu công thức hiện tại
        </button>
      </div>

      {saved.length === 0 ? (
        <p className="text-[11px] text-text-dark/60">
          Chưa có công thức riêng — chỉnh ảnh rồi bấm Lưu.
        </p>
      ) : (
        <ul className="space-y-2">
          {saved.map((recipe) => (
            <li key={recipe.name} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                {recipe.name}
              </span>
              <button
                type="button"
                className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                onClick={() => apply(recipe)}
              >
                Áp dụng
              </button>
              <button
                type="button"
                className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-semibold text-pink-600"
                onClick={() => removeSaved(recipe)}
              >
                Xoá
              </button>
            </li>
          ))}
        </ul>
      )}

      {msg && <p className="text-[11px] text-text-dark/70">{msg}</p>}
      <p className="mb-3 text-[11px] text-text-dark/60">
        Công thức lưu toàn bộ stack: chỉnh màu + filter + làm đẹp + nắn mặt + trang điểm + ánh sáng AI + nghệ thuật + nhuộm tóc.
      </p>
    </section>
  );
}
