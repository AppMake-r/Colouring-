import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  BookPlus,
  Check,
  Download,
  FileDown,
  FolderHeart,
  Info,
  Loader2,
  Maximize2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { PrintGuideView } from './components/PrintGuideView';
import { SvgSheetPreview } from './components/SvgSheetPreview';
import { ZoomModal } from './components/ZoomModal';
import {
  deletePageInCloud,
  fetchSavedBooks,
  fetchSavedPages,
  generateColoringPage,
  renamePageInCloud,
  saveBookToCloud,
  savePageToCloud,
} from './lib/api';
import { downloadPageAsPng, exportBookAsPdf } from './lib/exportUtils';
import { STARTER_PAGES } from './lib/starterPages';
import {
  CATEGORIES,
  CATEGORY_STARTER_IDEAS,
  COMPLEXITY_META,
} from './types';
import type {
  ColoringBook,
  ColoringCategory,
  ColoringComplexity,
  ColoringPage,
  UserProfile,
} from './types';

type ActiveTab = 'create' | 'library' | 'book' | 'guide';

const GUEST_PAGES_STORAGE_KEY = 'inkpress_guest_pages_v1';
const GUEST_BOOK_STORAGE_KEY = 'inkpress_guest_book_v1';

const DEFAULT_BOOK: ColoringBook = {
  id: 'default-book',
  title: 'My Custom Colouring Book',
  subtitle: 'Original Black & White Printable Pages',
  paperSize: 'letter',
  includeCover: true,
  pageIds: ['starter-lotus-mandala'],
};

function readGuestPages(): ColoringPage[] {
  try {
    const raw = localStorage.getItem(GUEST_PAGES_STORAGE_KEY);
    if (!raw) return STARTER_PAGES;
    const parsed = JSON.parse(raw) as ColoringPage[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : STARTER_PAGES;
  } catch {
    return STARTER_PAGES;
  }
}

function readGuestBook(): ColoringBook {
  try {
    const raw = localStorage.getItem(GUEST_BOOK_STORAGE_KEY);
    if (!raw) return DEFAULT_BOOK;
    const parsed = JSON.parse(raw) as Partial<ColoringBook>;
    return {
      id: parsed.id || DEFAULT_BOOK.id,
      title: parsed.title || DEFAULT_BOOK.title,
      subtitle: parsed.subtitle ?? DEFAULT_BOOK.subtitle,
      paperSize: parsed.paperSize === 'a4' ? 'a4' : 'letter',
      includeCover: parsed.includeCover ?? true,
      pageIds: Array.isArray(parsed.pageIds) ? parsed.pageIds : DEFAULT_BOOK.pageIds,
    };
  } catch {
    return DEFAULT_BOOK;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('create');

  // Auth state (Bearer token kept strictly in JS memory)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Studio generator controls
  const [selectedCategory, setSelectedCategory] = useState<ColoringCategory>('Animals');
  const [selectedComplexity, setSelectedComplexity] = useState<ColoringComplexity>('medium');
  const [customPrompt, setCustomPrompt] = useState('');
  const [addPageBorder, setAddPageBorder] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  // Pages & Book state
  const [pages, setPages] = useState<ColoringPage[]>(() => readGuestPages());
  const [activePageId, setActivePageId] = useState<string>(() => {
    const initial = readGuestPages();
    return initial[0]?.id || STARTER_PAGES[0].id;
  });
  const [book, setBook] = useState<ColoringBook>(() => readGuestBook());

  // Library filters & inline rename
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<ColoringCategory | 'All'>('All');
  const [libraryComplexity, setLibraryComplexity] = useState<ColoringComplexity | 'All'>('All');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Preview, Export & Feedback
  const [zoomPage, setZoomPage] = useState<ColoringPage | null>(null);
  const [downloadingPngId, setDownloadingPngId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [savingBook, setSavingBook] = useState(false);
  const [syncingGuestPages, setSyncingGuestPages] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Persist guest changes cleanly in localStorage when signed out
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_PAGES_STORAGE_KEY, JSON.stringify(pages));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [pages, user]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_BOOK_STORAGE_KEY, JSON.stringify(book));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [book, user]);

  const showToast = useCallback((message: string) => {
    setBannerMessage(message);
    window.setTimeout(() => {
      setBannerMessage((prev) => (prev === message ? null : prev));
    }, 3600);
  }, []);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) || pages[0] || STARTER_PAGES[0],
    [pages, activePageId]
  );

  const bookPages = useMemo(() => {
    const map = new Map(pages.map((p) => [p.id, p]));
    return book.pageIds.map((id) => map.get(id)).filter((p): p is ColoringPage => Boolean(p));
  }, [pages, book.pageIds]);

  const availablePagesForBook = useMemo(() => {
    const inBook = new Set(book.pageIds);
    return pages.filter((p) => !inBook.has(p.id));
  }, [pages, book.pageIds]);

  const filteredLibraryPages = useMemo(() => {
    const query = librarySearch.trim().toLowerCase();
    return pages.filter((p) => {
      if (libraryCategory !== 'All' && p.category !== libraryCategory) return false;
      if (libraryComplexity !== 'All' && p.complexity !== libraryComplexity) return false;
      if (
        query &&
        !p.title.toLowerCase().includes(query) &&
        !p.prompt.toLowerCase().includes(query) &&
        !p.category.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [pages, libraryCategory, libraryComplexity, librarySearch]);

  const guestCustomPagesCount = useMemo(
    () => pages.filter((p) => !p.isStarter && p.userId === 'guest').length,
    [pages]
  );

  // Load account pages and books after sign in
  const handleAuthSuccess = useCallback(
    async (loggedInUser: UserProfile, token: string) => {
      const localUnsaved = pages.filter((p) => !p.isStarter && p.userId === 'guest');
      setUser(loggedInUser);
      setAuthToken(token);

      try {
        const [{ pages: cloudPages }, { books: cloudBooks }] = await Promise.all([
          fetchSavedPages(token),
          fetchSavedBooks(token),
        ]);

        // Upload any guest-generated pages from this session seamlessly
        let mergedPages = cloudPages;
        if (localUnsaved.length > 0) {
          setSyncingGuestPages(true);
          try {
            const uploaded: ColoringPage[] = [];
            for (const gp of localUnsaved) {
              const res = await savePageToCloud(gp, token);
              uploaded.push(res.page);
            }
            const seen = new Set(uploaded.map((p) => p.id));
            mergedPages = [...uploaded, ...cloudPages.filter((p) => !seen.has(p.id))];
          } finally {
            setSyncingGuestPages(false);
          }
        }

        if (mergedPages.length > 0) {
          setPages(mergedPages);
          setActivePageId(mergedPages[0].id);
        } else {
          setPages(STARTER_PAGES);
          setActivePageId(STARTER_PAGES[0].id);
        }

        if (cloudBooks.length > 0) {
          setBook(cloudBooks[0]);
        } else if (mergedPages.length > 0) {
          setBook({
            ...DEFAULT_BOOK,
            id: crypto.randomUUID(),
            pageIds: [mergedPages[0].id],
          });
        }

        showToast(`Signed in as ${loggedInUser.name}`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Signed in, but could not load saved library.'
        );
      }
    },
    [pages, showToast]
  );

  function handleSignOut() {
    setUser(null);
    setAuthToken(null);
    const guestPages = readGuestPages();
    setPages(guestPages);
    setActivePageId(guestPages[0]?.id || STARTER_PAGES[0].id);
    setBook(readGuestBook());
    showToast('Signed out');
  }

  async function handleGeneratePage(overridePrompt?: string) {
    setGenerateError(null);
    setGenerating(true);
    try {
      const promptToUse = typeof overridePrompt === 'string' ? overridePrompt : customPrompt;
      const result = await generateColoringPage(
        {
          category: selectedCategory,
          complexity: selectedComplexity,
          customPrompt: promptToUse,
        },
        authToken
      );

      setPages((prev) => [result.page, ...prev]);
      setActivePageId(result.page.id);
      showToast(
        result.persisted
          ? `Created "${result.page.title}" and saved to your account`
          : `Created "${result.page.title}"`
      );
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : 'Could not generate colouring page. Please try again.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownloadPng(page: ColoringPage) {
    setDownloadingPngId(page.id);
    try {
      await downloadPageAsPng(page, addPageBorder);
      showToast(`Downloaded ${page.title}.png (2400 × 3000 px)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export PNG.');
    } finally {
      setDownloadingPngId(null);
    }
  }

  function handleTogglePageInBook(pageId: string) {
    setBook((prev) => {
      const exists = prev.pageIds.includes(pageId);
      const nextIds = exists
        ? prev.pageIds.filter((id) => id !== pageId)
        : [...prev.pageIds, pageId];
      return { ...prev, pageIds: nextIds };
    });
  }

  function handleMoveBookPage(index: number, direction: -1 | 1) {
    setBook((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.pageIds.length) return prev;
      const copy = [...prev.pageIds];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, pageIds: copy };
    });
  }

  async function handleSaveBookToAccount() {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    setSavingBook(true);
    try {
      // Ensure any starter page included in the book is persisted if needed
      const validIds = new Set(pages.map((p) => p.id));
      const cleanBook: ColoringBook = {
        ...book,
        pageIds: book.pageIds.filter((id) => validIds.has(id)),
      };
      const res = await saveBookToCloud(cleanBook, authToken);
      setBook(res.book);
      showToast('Book layout saved to your account');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save book.');
    } finally {
      setSavingBook(false);
    }
  }

  async function handleExportPdf() {
    if (bookPages.length === 0) return;
    setExportingPdf(true);
    setPdfProgress({ current: 0, total: bookPages.length + (book.includeCover ? 1 : 0) });
    try {
      await exportBookAsPdf({
        book,
        pages: bookPages,
        addBorder: addPageBorder,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      showToast(`Exported "${book.title}" PDF (${bookPages.length} pages)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to build PDF.');
    } finally {
      setExportingPdf(false);
      setPdfProgress(null);
    }
  }

  async function handleRenamePage(pageId: string) {
    const clean = editingTitle.trim();
    if (!clean) {
      setEditingPageId(null);
      return;
    }
    const target = pages.find((p) => p.id === pageId);
    setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, title: clean } : p)));
    setEditingPageId(null);

    if (authToken && target && !target.isStarter) {
      try {
        await renamePageInCloud(pageId, clean, authToken);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not rename page on server.');
      }
    }
  }

  async function handleDeletePage(page: ColoringPage) {
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== page.id);
      return next.length > 0 ? next : STARTER_PAGES;
    });
    setBook((prev) => ({
      ...prev,
      pageIds: prev.pageIds.filter((id) => id !== page.id),
    }));
    if (activePageId === page.id) {
      const remaining = pages.filter((p) => p.id !== page.id);
      setActivePageId(remaining[0]?.id || STARTER_PAGES[0].id);
    }

    if (authToken && !page.isStarter) {
      try {
        await deletePageInCloud(page.id, authToken);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not delete page from server.');
      }
    }
  }

  const isActiveInBook = book.pageIds.includes(activePage.id);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#111827] pb-16 md:pb-0">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white border-b border-[#E2E4E9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#create"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('create');
            }}
            className="font-serif text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            Inkpress Studio
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'create', label: 'Create' },
                { id: 'library', label: 'Saved Pages' },
                { id: 'book', label: 'Book Builder' },
                { id: 'guide', label: 'Print Guide' },
              ] as const
            ).map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'border-[#1E3A8A] text-[#111827]'
                      : 'border-transparent text-stone-600 hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                  {item.id === 'book' && bookPages.length > 0 && (
                    <span className="ml-1.5 font-mono text-xs tabular-nums text-stone-500">
                      ({bookPages.length})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1e326e] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span className="truncate max-w-[130px]">
                {user ? user.name.split(' ')[0] : 'Sign In'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Transient Feedback Banner */}
      {bannerMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 bg-[#111827] text-white text-sm px-4 py-3 rounded-lg shadow-lg max-w-sm"
        >
          {bannerMessage}
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1">
        {activeTab === 'create' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Column: Generator Controls */}
              <section className="lg:col-span-4 bg-white border border-[#E2E4E9] rounded-xl p-5 sm:p-6 space-y-6">
                <div>
                  <h1 className="font-serif text-2xl font-semibold text-[#111827] text-balance">
                    Create a Colouring Page
                  </h1>
                  <p className="text-sm text-stone-600 mt-1">
                    Original black-and-white line art sized for crisp home or studio printing.
                  </p>
                </div>

                {/* 01. Category Selection */}
                <div>
                  <span className="block text-xs font-medium text-stone-500 mb-2.5">
                    01. Choose Category
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                    {CATEGORIES.map((category) => {
                      const active = selectedCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setSelectedCategory(category)}
                          className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg border transition-colors text-left whitespace-nowrap truncate ${
                            active
                              ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                              : 'bg-white text-[#111827] border-[#E2E4E9] hover:border-stone-400 hover:bg-stone-50'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 02. Detail Level */}
                <div>
                  <span className="block text-xs font-medium text-stone-500 mb-2.5">
                    02. Line Detail Level
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 rounded-lg">
                    {(['easy', 'medium', 'detailed'] as const).map((level) => {
                      const active = selectedComplexity === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setSelectedComplexity(level)}
                          className={`min-h-[40px] px-2 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#111827] shadow-xs'
                              : 'text-stone-600 hover:text-[#111827]'
                          }`}
                        >
                          {COMPLEXITY_META[level].label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-stone-600 mt-2 leading-relaxed">
                    {COMPLEXITY_META[selectedComplexity].summary}
                  </p>
                </div>

                {/* 03. Subject Prompt */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="custom-subject-input"
                      className="text-xs font-medium text-stone-500"
                    >
                      03. Scene Idea (Optional)
                    </label>
                    {customPrompt && (
                      <button
                        type="button"
                        onClick={() => setCustomPrompt('')}
                        className="text-xs text-stone-500 hover:text-[#111827]"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    id="custom-subject-input"
                    rows={2}
                    maxLength={200}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder={`Leave blank for an original ${selectedCategory.toLowerCase()} surprise, or describe your scene...`}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] resize-none"
                  />

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {CATEGORY_STARTER_IDEAS[selectedCategory].map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => setCustomPrompt(idea)}
                        className="min-h-[32px] px-2.5 py-1 text-xs text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-md transition-colors text-left"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Print Frame Toggle */}
                <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2E4E9] cursor-pointer min-h-[44px]">
                  <span className="text-sm text-[#111827]">Include clean printable page border</span>
                  <input
                    type="checkbox"
                    checked={addPageBorder}
                    onChange={(e) => setAddPageBorder(e.target.checked)}
                    className="w-4 h-4 accent-[#1E3A8A]"
                  />
                </label>

                {generateError && (
                  <div
                    role="alert"
                    className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                  >
                    {generateError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGeneratePage()}
                  className="w-full min-h-[48px] px-5 py-3 text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1e326e] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Drawing Original Page...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Colouring Page</span>
                    </>
                  )}
                </button>
              </section>

              {/* Right Column: Live Sheet Preview & Recent Pages */}
              <section className="lg:col-span-8 space-y-6">
                <div className="bg-white border border-[#E2E4E9] rounded-xl p-4 sm:p-6">
                  {/* Sheet Header & Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2E4E9]">
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#111827] truncate">
                        {activePage.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                        {activePage.category} · {COMPLEXITY_META[activePage.complexity].label} ·{' '}
                        <span className="font-mono tabular-nums">2400 × 3000 px</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setZoomPage(activePage)}
                        className="min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#111827] border border-[#E2E4E9] rounded-lg hover:bg-stone-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Maximize2 className="w-4 h-4" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePageInBook(activePage.id)}
                        className={`min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                          isActiveInBook
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'text-[#111827] border-[#E2E4E9] hover:bg-stone-50'
                        }`}
                      >
                        {isActiveInBook ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <BookPlus className="w-4 h-4" />
                        )}
                        <span>{isActiveInBook ? 'Added to Book' : 'Add to Book'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingPngId === activePage.id}
                        onClick={() => handleDownloadPng(activePage)}
                        className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-stone-800 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {downloadingPngId === activePage.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        <span>Download PNG</span>
                      </button>
                    </div>
                  </div>

                  {/* Printable Paper Sheet Container */}
                  <div className="mt-5 bg-[#EFECE6] rounded-lg p-4 sm:p-8 flex items-center justify-center relative">
                    <div className="w-full max-w-[460px] bg-white shadow-md border border-stone-200">
                      {generating ? (
                        <div
                          className="w-full bg-white flex flex-col items-center justify-center p-8 text-center"
                          style={{ aspectRatio: '4 / 5' }}
                        >
                          <Loader2 className="w-8 h-8 animate-spin text-[#1E3A8A]" />
                          <p className="font-serif text-lg font-medium text-[#111827] mt-4">
                            Composing clean black outlines...
                          </p>
                          <p className="text-sm text-stone-500 mt-1 max-w-xs">
                            Drawing original {selectedCategory.toLowerCase()} artwork at{' '}
                            {selectedComplexity} detail level.
                          </p>
                        </div>
                      ) : (
                        <SvgSheetPreview
                          svg={activePage.svg}
                          title={activePage.title}
                          addBorder={addPageBorder}
                        />
                      )}
                    </div>
                  </div>

                  {/* Sheet Footer */}
                  <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-stone-600">
                    <p className="line-clamp-2">{activePage.prompt}</p>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => handleGeneratePage(activePage.prompt)}
                        className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#1E3A8A] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>New Variation</span>
                      </button>
                      {bookPages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('book')}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#111827] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Open Book Builder ({bookPages.length})</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Strip Preview of Every Generated Page */}
                <div className="bg-white border border-[#E2E4E9] rounded-xl p-4 sm:p-6">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-[#111827]">
                        Generated Page Previews
                      </h3>
                      <p className="text-xs text-stone-500">
                        Click any page to inspect, download as PNG, or add to your printable PDF book.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('library')}
                      className="text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                    >
                      View All ({pages.length})
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    {pages.slice(0, 8).map((page) => {
                      const isSelected = page.id === activePage.id;
                      return (
                        <button
                          key={page.id}
                          type="button"
                          onClick={() => setActivePageId(page.id)}
                          className={`group text-left rounded-lg border p-2 transition-colors ${
                            isSelected
                              ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 bg-[#1E3A8A]/[0.02]'
                              : 'border-[#E2E4E9] hover:border-stone-400 bg-white'
                          }`}
                        >
                          <div className="border border-stone-200 overflow-hidden bg-white">
                            <SvgSheetPreview
                              svg={page.svg}
                              title={page.title}
                              addBorder={addPageBorder}
                            />
                          </div>
                          <p className="mt-2 text-xs font-medium text-[#111827] truncate">
                            {page.title}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {page.category} · {COMPLEXITY_META[page.complexity].label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'library' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E4E9] pb-6">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-[#111827]">
                  Saved Colouring Pages
                </h1>
                <p className="text-sm text-stone-600 mt-1">
                  {user
                    ? `Cloud library synced for ${user.name} · ${pages.length} total pages`
                    : `Local session library (${pages.length} pages) · Sign in to store pages in your cloud account`}
                </p>
              </div>

              {!user && guestCustomPagesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#1E3A8A] border border-[#1E3A8A]/30 bg-white rounded-lg hover:bg-[#1E3A8A]/5 transition-colors whitespace-nowrap self-start md:self-auto"
                >
                  Sign In to Save {guestCustomPagesCount}{' '}
                  {guestCustomPagesCount === 1 ? 'Page' : 'Pages'} to Cloud
                </button>
              )}
              {syncingGuestPages && (
                <span className="text-xs text-stone-500 inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Syncing pages to cloud...
                </span>
              )}
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['All', ...CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryCategory(cat)}
                    className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      libraryCategory === cat
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-stone-700 border-[#E2E4E9] hover:bg-stone-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="grid grid-cols-4 gap-1 p-1 bg-stone-200/70 rounded-lg">
                  {(['All', 'easy', 'medium', 'detailed'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setLibraryComplexity(level)}
                      className={`min-h-[36px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        libraryComplexity === level
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-stone-600 hover:text-[#111827]'
                      }`}
                    >
                      {level === 'All' ? 'All Levels' : COMPLEXITY_META[level].label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder="Search pages..."
                    aria-label="Search saved pages"
                    className="w-full sm:w-56 min-h-[44px] pl-9 pr-3 text-sm bg-white border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>
            </div>

            {filteredLibraryPages.length === 0 ? (
              <div className="bg-white border border-[#E2E4E9] rounded-xl p-10 text-center">
                <p className="font-serif text-xl font-medium text-[#111827]">
                  No colouring pages match these filters
                </p>
                <p className="text-sm text-stone-600 mt-1">
                  Try clearing your search or create a fresh page in the Studio.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLibrarySearch('');
                    setLibraryCategory('All');
                    setLibraryComplexity('All');
                  }}
                  className="mt-4 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1e326e] transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredLibraryPages.map((page) => {
                  const inBook = book.pageIds.includes(page.id);
                  const isEditing = editingPageId === page.id;

                  return (
                    <article
                      key={page.id}
                      className="bg-white border border-[#E2E4E9] rounded-xl p-3.5 flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => setZoomPage(page)}
                        className="border border-stone-200 overflow-hidden bg-white hover:opacity-95 transition-opacity block w-full"
                        aria-label={`Inspect ${page.title}`}
                      >
                        <SvgSheetPreview
                          svg={page.svg}
                          title={page.title}
                          addBorder={addPageBorder}
                        />
                      </button>

                      <div className="mt-3 flex-1">
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleRenamePage(page.id);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              autoFocus
                              maxLength={80}
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              className="flex-1 min-h-[36px] px-2.5 text-sm border border-[#1E3A8A] rounded-md focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="min-h-[36px] px-2.5 text-xs font-medium bg-[#1E3A8A] text-white rounded-md"
                            >
                              Save
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-serif text-base font-semibold text-[#111827] leading-snug line-clamp-1">
                              {page.title}
                            </h3>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPageId(page.id);
                                setEditingTitle(page.title);
                              }}
                              aria-label={`Rename ${page.title}`}
                              className="p-1 text-stone-400 hover:text-[#111827] rounded"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <p className="text-xs text-stone-500 mt-1">
                          {page.category} · {COMPLEXITY_META[page.complexity].label}
                        </p>
                      </div>

                      <div className="mt-3 pt-3 border-t border-[#E2E4E9] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePageInBook(page.id)}
                          className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                            inBook
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'border-[#E2E4E9] text-[#111827] hover:bg-stone-50'
                          }`}
                        >
                          {inBook ? <Check className="w-3.5 h-3.5" /> : <BookPlus className="w-3.5 h-3.5" />}
                          <span>{inBook ? 'In Book' : 'Add to Book'}</span>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadPng(page)}
                            aria-label={`Download ${page.title} as PNG`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E2E4E9] text-[#111827] hover:bg-stone-50 transition-colors"
                          >
                            {downloadingPngId === page.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>

                          {pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeletePage(page)}
                              aria-label={`Delete ${page.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E2E4E9] text-stone-500 hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'book' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Book Settings */}
              <section className="lg:col-span-4 bg-white border border-[#E2E4E9] rounded-xl p-5 sm:p-6 space-y-5">
                <div>
                  <h1 className="font-serif text-2xl font-semibold text-[#111827]">
                    PDF Book Builder
                  </h1>
                  <p className="text-sm text-stone-600 mt-1">
                    Combine and order your generated pages into one printable colouring book PDF.
                  </p>
                </div>

                <div>
                  <label htmlFor="book-title" className="block text-sm font-medium text-[#111827] mb-1">
                    Book Title
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    maxLength={80}
                    value={book.title}
                    onChange={(e) => setBook((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="book-subtitle"
                    className="block text-sm font-medium text-[#111827] mb-1"
                  >
                    Subtitle or Author Name
                  </label>
                  <input
                    id="book-subtitle"
                    type="text"
                    maxLength={120}
                    value={book.subtitle}
                    onChange={(e) => setBook((prev) => ({ ...prev, subtitle: e.target.value }))}
                    placeholder="Illustrated for Pencils & Markers"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E2E4E9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#111827] mb-2">
                    Printable Paper Size
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'letter', label: 'US Letter (8.5×11")' },
                        { id: 'a4', label: 'A4 (210×297 mm)' },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setBook((prev) => ({ ...prev, paperSize: fmt.id }))}
                        className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          book.paperSize === fmt.id
                            ? 'bg-[#111827] text-white border-[#111827]'
                            : 'bg-white text-[#111827] border-[#E2E4E9] hover:bg-stone-50'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-[#E2E4E9]">
                  <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
                    <span className="text-sm text-[#111827]">Include printable cover page</span>
                    <input
                      type="checkbox"
                      checked={book.includeCover}
                      onChange={(e) =>
                        setBook((prev) => ({ ...prev, includeCover: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
                    <span className="text-sm text-[#111827]">Add page borders</span>
                    <input
                      type="checkbox"
                      checked={addPageBorder}
                      onChange={(e) => setAddPageBorder(e.target.checked)}
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                  </label>
                </div>

                <div className="pt-2 space-y-2.5">
                  <button
                    type="button"
                    disabled={exportingPdf || bookPages.length === 0}
                    onClick={handleExportPdf}
                    className="w-full min-h-[48px] px-5 py-3 text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1e326e] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {exportingPdf ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          Rendering PDF ({pdfProgress?.current ?? 0}/{pdfProgress?.total ?? 0})...
                        </span>
                      </>
                    ) : (
                      <>
                        <FileDown className="w-4 h-4" />
                        <span>Download Printable PDF ({bookPages.length} Pages)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={savingBook}
                    onClick={handleSaveBookToAccount}
                    className="w-full min-h-[44px] px-4 py-2 text-sm font-medium text-[#111827] border border-[#E2E4E9] rounded-lg hover:bg-stone-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {savingBook && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{user ? 'Save Book Layout to Cloud' : 'Sign In to Save Book'}</span>
                  </button>
                </div>
              </section>

              {/* Right Column: Page Sequence + Available Pages */}
              <section className="lg:col-span-8 space-y-6">
                <div className="bg-white border border-[#E2E4E9] rounded-xl p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E4E9]">
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#111827]">
                        Pages in This Book
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                        {book.includeCover ? '1 Cover Page + ' : ''}
                        {bookPages.length} Colouring {bookPages.length === 1 ? 'Page' : 'Pages'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('create')}
                      className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#1E3A8A] border border-[#1E3A8A]/25 rounded-lg hover:bg-[#1E3A8A]/5 transition-colors whitespace-nowrap"
                    >
                      Generate More Pages
                    </button>
                  </div>

                  {bookPages.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="font-serif text-lg font-medium text-[#111827]">
                        Your colouring book is empty
                      </p>
                      <p className="text-sm text-stone-600 mt-1">
                        Add pages from your library below or generate new pages in the Studio.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E4E9]">
                      {bookPages.map((page, idx) => (
                        <div
                          key={page.id}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="font-mono text-xs tabular-nums text-stone-500 w-6 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setZoomPage(page)}
                              className="w-12 sm:w-14 shrink-0 border border-stone-200 bg-white overflow-hidden"
                              aria-label={`Preview ${page.title}`}
                            >
                              <SvgSheetPreview
                                svg={page.svg}
                                title={page.title}
                                addBorder={addPageBorder}
                              />
                            </button>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#111827] truncate">
                                {page.title}
                              </p>
                              <p className="text-xs text-stone-500 truncate">
                                {page.category} · {COMPLEXITY_META[page.complexity].label}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveBookPage(idx, -1)}
                              aria-label={`Move ${page.title} up`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#E2E4E9] text-stone-700 hover:bg-stone-50 disabled:opacity-35 transition-colors"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === bookPages.length - 1}
                              onClick={() => handleMoveBookPage(idx, 1)}
                              aria-label={`Move ${page.title} down`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#E2E4E9] text-stone-700 hover:bg-stone-50 disabled:opacity-35 transition-colors"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePageInBook(page.id)}
                              aria-label={`Remove ${page.title} from book`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#E2E4E9] text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {availablePagesForBook.length > 0 && (
                  <div className="bg-white border border-[#E2E4E9] rounded-xl p-5 sm:p-6">
                    <h3 className="font-serif text-lg font-semibold text-[#111827] mb-3">
                      Add Saved Pages to Book
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {availablePagesForBook.map((page) => (
                        <div
                          key={page.id}
                          className="border border-[#E2E4E9] rounded-lg p-2 flex flex-col justify-between"
                        >
                          <div>
                            <div className="border border-stone-200 bg-white overflow-hidden">
                              <SvgSheetPreview
                                svg={page.svg}
                                title={page.title}
                                addBorder={addPageBorder}
                              />
                            </div>
                            <p className="mt-2 text-xs font-medium text-[#111827] truncate">
                              {page.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleTogglePageInBook(page.id)}
                            className="mt-2 w-full min-h-[38px] px-2 py-1 text-xs font-medium text-[#1E3A8A] border border-[#1E3A8A]/25 rounded-md hover:bg-[#1E3A8A]/5 transition-colors inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'guide' && <PrintGuideView />}
      </main>

      {/* Mobile Bottom Tab Bar (Compact 56px height, <7% of viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-[#E2E4E9] grid grid-cols-4"
      >
        {(
          [
            { id: 'create', label: 'Create', icon: Sparkles },
            { id: 'library', label: 'Pages', icon: FolderHeart },
            { id: 'book', label: `Book (${bookPages.length})`, icon: BookOpen },
            { id: 'guide', label: 'Guide', icon: Info },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#1E3A8A]' : 'text-stone-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ZoomModal
        page={zoomPage}
        addBorder={addPageBorder}
        isInBook={zoomPage ? book.pageIds.includes(zoomPage.id) : false}
        onClose={() => setZoomPage(null)}
        onDownloadPng={handleDownloadPng}
        onToggleBook={handleTogglePageInBook}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        currentUser={user}
        onSignOut={handleSignOut}
        localPageCount={guestCustomPagesCount}
      />
    </div>
  );
}
