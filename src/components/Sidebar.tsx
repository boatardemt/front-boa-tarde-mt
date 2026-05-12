import * as Icons from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCategories } from '../lib/store';

export default function Sidebar() {
  const { categories } = useCategories();

  return (
    <aside className="sticky top-24 hidden h-fit w-64 shrink-0 lg:flex flex-col gap-6 px-4">
      <div>
        <h2 className="text-xl font-bold">Conteúdos</h2>
        <p className="text-xs text-secondary">Explorar conteúdos</p>
      </div>
      <nav className="flex flex-col gap-1">
        {categories.filter(c => c.showInSidebar).sort((a,b) => a.order - b.order).map((cat) => {
          const formattedIcon = (cat.icon || '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
          const Icon = (Icons as any)[formattedIcon] || Icons.LayoutGrid;
          return (
            <NavLink
              key={cat.id}
              to={`/category/${cat.slug}`}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-4 py-2 text-sm font-medium transition-all hover:bg-surface-container active:scale-95 ${
                  isActive ? 'bg-secondary-container text-primary font-semibold' : 'text-secondary'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              {cat.name}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
