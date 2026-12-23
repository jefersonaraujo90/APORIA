import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, Crosshair, FileText, Hammer, Layers, MapPin, ShoppingBag } from 'lucide-react';
import {
  APORIA_BOOKS,
  APORIA_DOCUMENTS,
  countTotalBookChapters,
} from '../../data/bookCatalog';
import {
  AMMO_RECIPES,
  MAP_NODES,
} from '../../data/widDatabase';
import type { AmmoKey, BookBlock, TextRun } from '../../data/widDatabase';
import {
  AMMO_BALLISTICS,
  canCraftAmmoRecipe,
  MAP_NODE_TO_WORLD_REGION,
  WORLD_TELEPORT_LANDMARKS,
  WORLD_TELEPORT_LIST,
  type ForgeMaterials,
  type WorldRegionId,
} from '../../game/mechanicsV52';
import { AzgaarAtlasMap } from './AzgaarAtlasMap';
export { GrandKingdomShopView as ShopView } from './GrandKingdomShopView';

/* ========================================================================= */
/* 5. FORJA DE MUNIÇÃO & CÁPSULAS DE ESTIGE (2 JANELAS .rpg-window)          */
/* ========================================================================= */
interface ForgeViewProps {
  ammoStock: Record<AmmoKey, number>;
  activeAmmo: AmmoKey;
  onSelectActiveAmmo: (key: AmmoKey) => void;
  forgeMaterials: ForgeMaterials;
  onCraftAmmo: (key: AmmoKey, name: string) => void;
  forgeLog: string;
  onOpenMerchantSupplies?: () => void;
}

export const ForgeView: React.FC<ForgeViewProps> = ({
  ammoStock,
  activeAmmo,
  onSelectActiveAmmo,
  forgeMaterials,
  onCraftAmmo,
  forgeLog,
  onOpenMerchantSupplies,
}) => {
  return (
    <section
      id="view-FORGE"
      data-testid="forge-view"
      className="w-full h-full rpg-screen-backdrop p-2.5 grid grid-cols-1 lg:grid-cols-[55fr_45fr] gap-2.5 min-h-0 overflow-hidden view-transition"
    >
      {/* JANELA ESQUERDA (55%): BANCADA DE FORJA COM AS 6 RECEITAS CANÔNICAS */}
      <div className="rpg-window p-3.5 flex flex-col gap-3 min-h-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15 shrink-0">
          <h2 className="rpg-label text-[18px] inline-flex items-center gap-2">
            <Hammer className="w-5 h-5 text-[#ebd084]" />
            <span>BANCADA DE MUNIÇÃO &amp; CÁPSULAS DE ESTIGE</span>
          </h2>
          <span className="rpg-value text-[14px] text-[#4ce0f5]">+2 un. por forja</span>
        </div>

        <p className="rpg-text text-[14px] text-[#dce6f0] leading-relaxed shrink-0">
          Forje projéteis de Estige e Cartuchos de Obsidiana usando materiais obtidos no{' '}
          <strong className="text-[#ebd084]">Combate Tático 2.5D</strong> ou no{' '}
          <strong className="text-[#ebd084]">Mercador</strong>. Dispare a munição equipada com a
          tecla <strong className="text-[#ebd084]">[X]</strong>.
        </p>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-2">
          {AMMO_RECIPES.map((r) => {
            const check = canCraftAmmoRecipe(r.key, forgeMaterials);
            return (
              <div
                key={r.key}
                data-testid={`forge-recipe-${r.key}`}
                className="rpg-roster-plate px-3.5 py-2.5 gap-3 shrink-0 !items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="rpg-title text-[16px] text-white leading-tight">
                      {r.name}
                    </strong>
                    <span className="text-[14px] text-[#ebd084] tabular-nums shrink-0">
                      {check.cost.lascaFerro} Ferro · {check.cost.chumbo} Chumbo ·{' '}
                      {check.cost.polvora} Pólvora
                    </span>
                  </div>
                  <p className="rpg-text text-[14px] text-[#c8d6e5] leading-snug">{r.desc}</p>
                  {!check.ok ? (
                    <span
                      data-testid={`forge-missing-${r.key}`}
                      className="text-[14px] font-bold text-[#fda4af] block"
                    >
                      {check.missingSummary}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  data-testid={`forge-craft-${r.key}`}
                  disabled={!check.ok}
                  onClick={() => onCraftAmmo(r.key, r.name)}
                  className={`rpg-nav-btn px-3.5 py-2 shrink-0 ${check.ok ? 'active' : ''}`}
                >
                  Forjar +2
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* JANELA DIREITA (45%): ESTOQUE EM 3 LINHAS TABULARES + CARTUCHEIRA ATIVA */}
      <div className="rpg-window p-3.5 flex flex-col justify-between gap-3 min-h-0 overflow-hidden">
        <div className="flex flex-col gap-3 min-h-0 overflow-y-auto pr-1">
          {/* Estoque de Materiais em 3 Linhas Tabulares Limpas (Sem 3 Caixas Gigantes) */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
              <h3 className="rpg-label text-[17px]">ESTOQUE DE MATERIAIS</h3>
              {onOpenMerchantSupplies ? (
                <button
                  type="button"
                  data-testid="forge-buy-supplies-btn"
                  onClick={onOpenMerchantSupplies}
                  className="rpg-btn px-3 py-1 inline-flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Comprar Suprimentos</span>
                </button>
              ) : null}
            </div>

            <div className="flex flex-col">
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Lasca de Ferro</span>
                <strong data-testid="mat-ferro" className="rpg-value text-[17px] text-[#4ce0f5]">
                  {forgeMaterials.lascaFerro} un.
                </strong>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Chumbo</span>
                <strong data-testid="mat-chumbo" className="rpg-value text-[17px] text-white">
                  {forgeMaterials.chumbo} un.
                </strong>
              </div>
              <div className="rpg-stat-row">
                <span className="rpg-label text-[15px]">Pólvora</span>
                <strong data-testid="mat-polvora" className="rpg-value text-[17px] text-[#fda4af]">
                  {forgeMaterials.polvora} un.
                </strong>
              </div>
            </div>
          </div>

          {/* Cartucheira Ativa para Combate Tático 2.5D */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/15">
              <h3 className="rpg-label text-[17px] inline-flex items-center gap-1.5">
                <Crosshair className="w-4 h-4 text-[#ebd084]" />
                <span>CARTUCHEIRA ATIVA (COMBATE TÁTICO 2.5D)</span>
              </h3>
              <span className="rpg-value text-[14px] text-[#4ce0f5]">
                Ativa: {AMMO_BALLISTICS[activeAmmo].label}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {(Object.entries(ammoStock) as [AmmoKey, number][]).map(([k, v]) => {
                const isSelected = activeAmmo === k;
                const spec = AMMO_BALLISTICS[k];
                return (
                  <div
                    key={k}
                    className={`rpg-roster-plate px-3 py-2 gap-2 ${isSelected ? 'active' : ''}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rpg-title text-[15px] text-white">{spec.label}</span>
                        <strong
                          data-testid={`ammo-stock-${k}`}
                          className="rpg-label text-[15px] tabular-nums shrink-0"
                        >
                          {v} un.
                        </strong>
                      </div>
                      <span className="rpg-text text-[14px] text-[#c8d6e5] block truncate">
                        AD {spec.baseAd} · AP {spec.baseAp} · {spec.effectNote}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid={`select-active-ammo-${k}`}
                      onClick={() => onSelectActiveAmmo(k)}
                      className={`rpg-btn px-3 py-1.5 shrink-0 ${isSelected ? 'active' : ''}`}
                    >
                      {isSelected ? 'Equipada [X]' : 'Equipar [X]'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Log de Status no Rodapé */}
        <div
          data-testid="forge-status-log"
          className="px-3 py-2 bg-[#0c121b] border-l-4 border-l-[#ebd084] border border-white/15 rpg-text text-[14px] text-[#dce6f0] shrink-0"
        >
          {forgeLog}
        </div>
      </div>
    </section>
  );
};

/* ========================================================================= */
/* 6. MAPA INTERATIVO DE AENARA (2 JANELAS .rpg-window: 70% | 30%)           */
/* ========================================================================= */
interface MapViewProps {
  selectedNodeId: string;
  onSelectNode: (id: string) => void;
  onRegionalAction: (nodeId: string, actionLabel: string) => void;
  onTeleportToRegion: (regionId: WorldRegionId) => void;
  regionalNotice: string | null;
  editMode?: boolean;
}

export const MapView: React.FC<MapViewProps> = ({
  selectedNodeId,
  onSelectNode,
  onRegionalAction,
  onTeleportToRegion,
  regionalNotice,
  editMode = false,
}) => {
  const node = MAP_NODES[selectedNodeId] ?? MAP_NODES.sol_poente;
  const linkedRegionId: WorldRegionId = MAP_NODE_TO_WORLD_REGION[node.id] ?? 'bridge';
  const linkedLandmark = WORLD_TELEPORT_LANDMARKS[linkedRegionId];
  const allNodes = Object.values(MAP_NODES);

  return (
    <section
      id="view-MAP"
      data-testid="map-view"
      className="w-full h-full rpg-screen-backdrop p-2.5 grid grid-cols-1 lg:grid-cols-[70fr_30fr] gap-2.5 min-h-0 overflow-hidden view-transition"
    >
      {/* JANELA ESQUERDA/CENTRAL (70%): ATLAS INTERATIVO / MAPA AUTORAL KRITA */}
      <AzgaarAtlasMap
        selectedNodeId={selectedNodeId}
        onSelectNode={onSelectNode}
        editMode={editMode}
      />

      {/* JANELA DIREITA (30%): DOSSIÊ CARTOGRÁFICO & VIAGEM RÁPIDA (ESCURO, ZERO CREME) */}
      <aside className="rpg-window p-3.5 flex flex-col gap-3 min-h-0 overflow-hidden">
        {/* Cabeçalho Fixo da Região Selecionada + Botão de Viagem (Nunca corta ao rolar a lista) */}
        <div className="shrink-0 flex flex-col gap-2.5 pb-2.5 border-b border-white/15">
          <div className="space-y-1">
            <span className="rpg-label text-[14px] block">{node.scale}</span>
            <h3 className="rpg-title text-[20px] text-[#ebd084] leading-snug">{node.title}</h3>
            <p className="rpg-text text-[14px] text-[#f0f4f8] leading-relaxed">{node.desc}</p>
          </div>

          <button
            type="button"
            data-testid="map-teleport-selected"
            onClick={() => onTeleportToRegion(linkedRegionId)}
            className="rpg-nav-btn active w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-[14px]"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Viajar para Região na Exploração 2D ({linkedLandmark.label})</span>
          </button>

          {regionalNotice ? (
            <div className="px-3 py-2 bg-[#1a2434] border-l-4 border-l-[#ebd084] border border-white/15 rpg-text text-[14px] text-[#ebd084]">
              {regionalNotice}
            </div>
          ) : null}
        </div>

        {/* Lista Rolável de Interações, 11 Regiões Canônicas e Marcos */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-3">
          {/* Ações Regionais */}
          <div className="space-y-1.5">
            <span className="rpg-label text-[14px] block">INTERAÇÕES REGIONAIS</span>
            {node.actions.map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => onRegionalAction(node.id, act)}
                className="rpg-roster-plate px-3 py-2 text-left"
              >
                <span className="truncate">{act}</span>
                <span className="text-[#ebd084] shrink-0">➔</span>
              </button>
            ))}
          </div>

          {/* Lista Clicável das 11 Regiões Canônicas de Aenara */}
          <div className="space-y-1.5 pt-2 border-t border-white/15">
            <span className="rpg-label text-[14px] inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#ebd084]" />
              <span>REGIÕES CANÔNICAS DE AENARA ({allNodes.length})</span>
            </span>
            <div className="flex flex-col gap-1">
              {allNodes.map((n) => {
                const isSelected = n.id === node.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    data-testid={`map-region-item-${n.id}`}
                    onClick={() => onSelectNode(n.id)}
                    className={`rpg-roster-plate px-2.5 py-1.5 text-left ${
                      isSelected ? 'active' : ''
                    }`}
                  >
                    <span className="truncate">{n.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Marcos Diretos da Exploração 2D */}
          <div className="space-y-1.5 pt-2 border-t border-white/15">
            <span className="rpg-label text-[14px] block">MARCOS DE EXPLORAÇÃO 2D</span>
            <div className="flex flex-col gap-1">
              {WORLD_TELEPORT_LIST.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  data-testid={`map-teleport-region-${lm.id}`}
                  onClick={() => onTeleportToRegion(lm.id)}
                  className={`rpg-roster-plate px-2.5 py-1.5 text-left ${
                    lm.id === linkedRegionId ? 'active' : ''
                  }`}
                >
                  <span className="truncate">{lm.label}</span>
                  <span className="text-[#ebd084] shrink-0">➔</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/15 rpg-text text-[14px] text-[#b8c7d6] shrink-0">
          Cartografia sem minimapa na tela de gameplay: a exploração usa marcos geográficos reais.
        </div>
      </aside>
    </section>
  );
};

/* ========================================================================= */
/* 8. LIVRO DIGITAL (CRÔNICA & ENCICLOPÉDIA CANÔNICA EM 2 .rpg-window)       */
/* ========================================================================= */
interface BookViewProps {
  selectedVolId: string;
  onSelectVol: (id: string) => void;
}

function renderRuns(runs: TextRun[]): React.ReactNode {
  return runs.map((r, idx) => {
    if (r.strong && r.em) {
      return (
        <strong key={idx} className="text-[#ebd084] font-bold">
          <em>{r.text}</em>
        </strong>
      );
    }
    if (r.strong) {
      return (
        <strong key={idx} className="text-[#ebd084] font-bold">
          {r.text}
        </strong>
      );
    }
    if (r.em) {
      return (
        <em key={idx} className="text-[#dce6f0]">
          {r.text}
        </em>
      );
    }
    return <React.Fragment key={idx}>{r.text}</React.Fragment>;
  });
}

function renderBookBlock(block: BookBlock, idx: number): React.ReactNode {
  if (block.type === 'h2') {
    return (
      <h2 key={idx} className="rpg-label text-[22px] text-[#ebd084] pt-2 leading-snug">
        {block.text}
      </h2>
    );
  }
  if (block.type === 'h3') {
    return (
      <h3 key={idx} className="rpg-label text-[18px] text-[#ebd084] pt-3 leading-snug">
        {block.text}
      </h3>
    );
  }
  if (block.type === 'p') {
    return (
      <p key={idx} className="text-[17px] leading-[1.75] text-[#f0f4f8]">
        {renderRuns(block.runs)}
      </p>
    );
  }
  if (block.type === 'ul') {
    return (
      <ul key={idx} className="list-disc pl-6 space-y-2 text-[17px] leading-[1.75] text-[#f0f4f8]">
        {block.items.map((item, i) => (
          <li key={i}>{renderRuns(item)}</li>
        ))}
      </ul>
    );
  }
  return (
    <ol key={idx} className="list-decimal pl-6 space-y-2 text-[17px] leading-[1.75] text-[#f0f4f8]">
      {block.items.map((item, i) => (
        <li key={i}>{renderRuns(item)}</li>
      ))}
    </ol>
  );
}

export const BookView: React.FC<BookViewProps> = ({ selectedVolId, onSelectVol }) => {
  const [librarySection, setLibrarySection] = useState<'books' | 'docs'>(() =>
    selectedVolId.startsWith('doc_') ? 'docs' : 'books',
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(() => {
    const match = APORIA_BOOKS.find((b) => b.id === selectedVolId);
    return match ? match.id : APORIA_BOOKS[0].id;
  });
  const [selectedDocId, setSelectedDocId] = useState<string>(() => {
    const match = APORIA_DOCUMENTS.find((d) => d.id === selectedVolId);
    return match ? match.id : APORIA_DOCUMENTS[0].id;
  });
  const [selectedArcByBook, setSelectedArcByBook] = useState<Record<string, string>>({});
  const [selectedChapterByArc, setSelectedChapterByArc] = useState<Record<string, string>>({});

  const activeBook = useMemo(
    () => APORIA_BOOKS.find((b) => b.id === selectedBookId) ?? APORIA_BOOKS[0],
    [selectedBookId],
  );
  const activeArc = useMemo(() => {
    const chosenArcId = selectedArcByBook[activeBook.id];
    return activeBook.arcs.find((a) => a.id === chosenArcId) ?? activeBook.arcs[0];
  }, [activeBook, selectedArcByBook]);

  const activeChapterMode = selectedChapterByArc[activeArc.id] ?? 'ALL';
  const activeChapter =
    activeChapterMode === 'ALL'
      ? null
      : activeArc.chapters.find((c) => c.id === activeChapterMode) ?? activeArc.chapters[0];

  const activeDoc = useMemo(
    () => APORIA_DOCUMENTS.find((d) => d.id === selectedDocId) ?? APORIA_DOCUMENTS[0],
    [selectedDocId],
  );

  const handleSelectBook = (bookId: string) => {
    setLibrarySection('books');
    setSelectedBookId(bookId);
    onSelectVol(bookId);
  };

  const handleSelectDoc = (docId: string) => {
    setLibrarySection('docs');
    setSelectedDocId(docId);
    onSelectVol(docId);
  };

  return (
    <section
      id="view-BOOK"
      data-testid="book-view"
      className="w-full h-full rpg-screen-backdrop p-2.5 grid grid-cols-1 lg:grid-cols-[29fr_71fr] gap-2.5 min-h-0 overflow-hidden view-transition"
    >
      {/* JANELA ESQUERDA (29%): BIBLIOTECA ESTRUTURADA (LIVROS SEPARADOS 1–6 + DOCUMENTOS) */}
      <aside className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
        <div className="pb-2 border-b border-white/15 shrink-0 space-y-2">
          <div>
            <h2 className="rpg-label text-[17px] inline-flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#ebd084]" />
              <span>LIVRO DIGITAL · APORIA</span>
            </h2>
            <p className="rpg-text text-[14px] text-[#c8d6e5] mt-0.5">
              Livros 1 a 6 separados, Arcos, Capítulos &amp; Documentos
            </p>
          </div>

          {/* Seletor de Seção: Livros vs. Documentos */}
          <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Seções da Biblioteca">
            <button
              type="button"
              role="tab"
              aria-selected={librarySection === 'books'}
              data-testid="book-section-books"
              onClick={() => setLibrarySection('books')}
              className={`rpg-nav-btn py-1.5 px-2 text-[14px] flex items-center justify-center gap-1.5 ${
                librarySection === 'books' ? 'active' : ''
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Livros ({APORIA_BOOKS.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={librarySection === 'docs'}
              data-testid="book-section-docs"
              onClick={() => setLibrarySection('docs')}
              className={`rpg-nav-btn py-1.5 px-2 text-[14px] flex items-center justify-center gap-1.5 ${
                librarySection === 'docs' ? 'active' : ''
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Docs ({APORIA_DOCUMENTS.length})</span>
            </button>
          </div>
        </div>

        {/* Lista da Seção Ativa */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1.5">
          {librarySection === 'books'
            ? APORIA_BOOKS.map((book) => {
                const active = activeBook.id === book.id;
                const chapterCount = countTotalBookChapters(book);
                return (
                  <button
                    key={book.id}
                    type="button"
                    data-testid={`book-vol-${book.id}`}
                    onClick={() => handleSelectBook(book.id)}
                    className={`rpg-roster-plate !flex-col !items-stretch px-3 py-2 text-left gap-1 shrink-0 ${
                      active ? 'active' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[#ebd084] leading-tight">
                        {book.tag}
                      </span>
                      <span className="text-[13px] text-[#9eb4c7] font-semibold tabular-nums">
                        {book.arcs.length} {book.arcs.length === 1 ? 'arco' : 'arcos'} · {chapterCount} cap.
                      </span>
                    </div>
                    <span className="text-[14px] text-white leading-snug">{book.title}</span>
                    <span className="text-[13px] text-[#b9cadb] leading-tight">{book.period}</span>
                  </button>
                );
              })
            : APORIA_DOCUMENTS.map((doc) => {
                const active = activeDoc.id === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    data-testid={`book-doc-${doc.id}`}
                    onClick={() => handleSelectDoc(doc.id)}
                    className={`rpg-roster-plate !flex-col !items-stretch px-3 py-2 text-left gap-1 shrink-0 ${
                      active ? 'active' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[#ebd084] leading-tight">
                        {doc.code}
                      </span>
                      <span className="text-[13px] text-[#7dd3fc] font-semibold">
                        {doc.categoryLabel}
                      </span>
                    </div>
                    <span className="text-[14px] text-white leading-snug">{doc.title}</span>
                  </button>
                );
              })}
        </div>
      </aside>

      {/* JANELA DIREITA (71%): ESTRUTURA DE ARCOS, CAPÍTULOS, PÁGINAS & LEITURA */}
      <article className="rpg-window p-4 flex flex-col gap-3 min-h-0 overflow-hidden">
        {librarySection === 'books' ? (
          <>
            {/* Cabeçalho do Livro Selecionado */}
            <header className="pb-2.5 border-b border-white/15 shrink-0 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1
                  data-testid="book-active-title"
                  className="rpg-label text-[20px] text-[#ebd084] leading-tight"
                >
                  {activeBook.title}
                </h1>
                <span className="rpg-value text-[14px] text-[#c8d6e5]">
                  {activeBook.totalPagesLabel}
                </span>
              </div>
              <p className="rpg-text text-[14px] text-[#c8d6e5] leading-snug">
                {activeBook.summary}
              </p>
            </header>

            {/* Barra de Arcos do Livro */}
            <div
              data-testid="book-arcs-strip"
              className="shrink-0 flex flex-wrap items-center gap-1.5 pb-2 border-b border-white/15"
            >
              <span className="rpg-label text-[14px] inline-flex items-center gap-1 mr-1">
                <Layers className="w-4 h-4 text-[#ebd084]" />
                <span>ARCOS:</span>
              </span>
              {activeBook.arcs.map((arc) => {
                const isArcActive = arc.id === activeArc.id;
                return (
                  <button
                    key={arc.id}
                    type="button"
                    data-testid={`book-arc-${arc.id}`}
                    onClick={() =>
                      setSelectedArcByBook((prev) => ({ ...prev, [activeBook.id]: arc.id }))
                    }
                    className={`rpg-nav-btn px-2.5 py-1 text-[14px] ${isArcActive ? 'active' : ''}`}
                  >
                    {arc.code}: {arc.title}
                  </button>
                );
              })}
            </div>

            {/* Barra de Capítulos & Páginas do Arco Ativo */}
            <div
              data-testid="book-chapters-strip"
              className="shrink-0 flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                data-testid="book-chapter-all"
                onClick={() =>
                  setSelectedChapterByArc((prev) => ({ ...prev, [activeArc.id]: 'ALL' }))
                }
                className={`rpg-btn px-2.5 py-1 text-[14px] ${
                  activeChapterMode === 'ALL' ? 'active' : ''
                }`}
              >
                Arco Completo ({activeArc.chapters.length} cap.)
              </button>
              {activeArc.chapters.map((ch) => {
                const isChActive = activeChapterMode === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`book-chapter-${ch.id}`}
                    onClick={() =>
                      setSelectedChapterByArc((prev) => ({ ...prev, [activeArc.id]: ch.id }))
                    }
                    className={`rpg-btn px-2.5 py-1 text-[14px] flex items-center gap-1.5 ${
                      isChActive ? 'active' : ''
                    }`}
                  >
                    <span className="text-[#ebd084]">{ch.numberLabel}</span>
                    <span>{ch.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Painel de Leitura Literária */}
            <div
              data-testid="book-reading-canvas"
              className="flex-1 min-h-0 overflow-y-auto bg-[#131a24] border border-[#6e8191]/60 px-6 py-5 space-y-5 font-['Plus_Jakarta_Sans',sans-serif] font-semibold [text-shadow:1px_1px_0px_#000000]"
            >
              <div className="pb-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="rpg-label text-[15px]">
                    {activeArc.code} — {activeArc.title}
                  </div>
                  <div className="text-[14px] text-[#b9cadb]">{activeArc.period}</div>
                </div>
                <span className="px-2.5 py-1 bg-[#182231] border border-[#6e8191] text-[14px] text-[#ebd084]">
                  {activeChapter ? activeChapter.pagesLabel : `${activeArc.chapters.length} capítulo(s) catalogados`}
                </span>
              </div>

              {(activeChapter ? [activeChapter] : activeArc.chapters).map((ch) => (
                <div key={ch.id} className="space-y-3 pb-4 border-b border-white/10 last:border-b-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[15px] text-[#7dd3fc] font-bold">
                      {ch.numberLabel} · {ch.title}
                    </span>
                    <span className="text-[14px] text-[#9eb4c7]">{ch.pagesLabel}</span>
                  </div>
                  {ch.blocks.map((block, idx) => renderBookBlock(block, idx))}
                </div>
              ))}
            </div>

            <footer className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 rpg-text text-[14px] text-[#b8c7d6] shrink-0">
              <span>{activeBook.tag} · {activeArc.code} · Estrutura pronta para novos capítulos e páginas</span>
              <span>APORIA — Crônicas de Aenara</span>
            </footer>
          </>
        ) : (
          /* MODO DOCUMENTOS & CÓDICES */
          <>
            <header className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/15 shrink-0">
              <div>
                <div className="text-[14px] font-bold text-[#7dd3fc]">
                  {activeDoc.code} · {activeDoc.categoryLabel}
                </div>
                <h1
                  data-testid="book-active-title"
                  className="rpg-label text-[20px] text-[#ebd084] leading-tight"
                >
                  {activeDoc.title}
                </h1>
              </div>
              <span className="rpg-value text-[14px] text-[#c8d6e5]">{activeDoc.meta}</span>
            </header>

            <div
              data-testid="book-reading-canvas"
              className="flex-1 min-h-0 overflow-y-auto bg-[#131a24] border border-[#6e8191]/60 px-6 py-5 space-y-4 font-['Plus_Jakarta_Sans',sans-serif] font-semibold [text-shadow:1px_1px_0px_#000000]"
            >
              {activeDoc.blocks.map((block, idx) => renderBookBlock(block, idx))}
            </div>

            <footer className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 rpg-text text-[14px] text-[#b8c7d6] shrink-0">
              <span>Documentos &amp; Códices Oficiais de APORIA — Crônicas de Aenara</span>
              <span>{activeDoc.code} · {activeDoc.categoryLabel}</span>
            </footer>
          </>
        )}
      </article>
    </section>
  );
};
