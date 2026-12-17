import React, { useMemo, useState } from 'react';
import {
  Brain,
  Pin,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';

const CATEGORIES = ['All', 'Decision', 'Milestone', 'Protocol', 'Culture'];

export default function MemoryWall({
  memories = [],
  onAddMemory,
  onTogglePin,
  onClose,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isComposing, setIsComposing] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newCategory, setNewCategory] = useState('Decision');

  const filteredMemories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return memories
      .filter((item) => {
        const matchesCategory =
          selectedCategory === 'All' || item.category === selectedCategory;
        const matchesQuery =
          !query ||
          item.title.toLowerCase().includes(query) ||
          item.summary.toLowerCase().includes(query) ||
          item.author.toLowerCase().includes(query) ||
          item.tags?.some((tag) => tag.toLowerCase().includes(query));
        return matchesCategory && matchesQuery;
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [memories, searchQuery, selectedCategory]);

  const handleCreateMemory = (event) => {
    event.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) {
      onNotify?.('Please enter both a memory title and summary.', 'warning');
      return;
    }

    onAddMemory?.({
      id: `mem-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      author: 'Michael Scott',
      date: 'Just now',
      tags: ['Branch Note', newCategory],
      pinned: true,
      summary: newSummary.trim(),
      impact: 'Added directly to the Scranton Memory Wall.',
    });

    setNewTitle('');
    setNewSummary('');
    setIsComposing(false);
    onNotify?.('Pinned new memory to the Scranton Memory Wall.', 'success');
  };

  return (
    <section className="feature-panel glass-panel" aria-label="Memory Wall">
      <div className="feature-panel__header">
        <div className="feature-panel__title-group">
          <div className="feature-panel__icon feature-panel__icon--violet">
            <Brain size={20} />
          </div>
          <div>
            <h2>Memory Wall</h2>
            <p>Institutional branch knowledge, pinned decisions &amp; culture milestones</p>
          </div>
        </div>
        <div className="feature-panel__header-actions">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setIsComposing((prev) => !prev)}
          >
            <Plus size={15} />
            <span>{isComposing ? 'Cancel' : 'Pin Memory'}</span>
          </button>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Memory Wall"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {isComposing ? (
        <form className="memory-compose" onSubmit={handleCreateMemory}>
          <div className="memory-compose__row">
            <input
              type="text"
              className="input-field"
              placeholder="Memory headline (e.g., Approved Q4 Pretzel & Sales Sync)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <select
              className="input-field input-field--select"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            >
              {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <textarea
            className="input-field input-field--textarea"
            rows={2}
            placeholder="Summarize the decision, context, or milestone..."
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
          />
          <div className="memory-compose__footer">
            <span className="muted-hint">
              <Sparkles size={13} /> Indexed automatically for RE:JOIN AI search
            </span>
            <button type="submit" className="btn-primary btn-sm">
              Save to Wall
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search memories, authors, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="filter-pills">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`filter-pill ${
                selectedCategory === category ? 'filter-pill--active' : ''
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-scroll-body">
        {filteredMemories.length === 0 ? (
          <div className="empty-state">
            <Brain size={28} />
            <h3>No matching branch memories</h3>
            <p>Try clearing your search filter or pin a new memory to the wall.</p>
          </div>
        ) : (
          <div className="memory-grid">
            {filteredMemories.map((item) => (
              <article
                key={item.id}
                className={`memory-card ${item.pinned ? 'memory-card--pinned' : ''}`}
              >
                <div className="memory-card__top">
                  <span className="category-badge">{item.category}</span>
                  <button
                    type="button"
                    className={`pin-btn ${item.pinned ? 'pin-btn--active' : ''}`}
                    onClick={() => onTogglePin?.(item.id)}
                    title={item.pinned ? 'Unpin memory' : 'Pin memory'}
                  >
                    <Pin size={14} />
                  </button>
                </div>
                <h3>{item.title}</h3>
                <p className="memory-card__summary">{item.summary}</p>
                {item.impact ? (
                  <div className="memory-card__impact">
                    <Sparkles size={13} />
                    <span>{item.impact}</span>
                  </div>
                ) : null}
                <div className="memory-card__tags">
                  {item.tags?.map((tag) => (
                    <span key={tag} className="tag-chip">
                      <Tag size={11} />
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="memory-card__meta">
                  <span>{item.author}</span>
                  <span>{item.date}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
