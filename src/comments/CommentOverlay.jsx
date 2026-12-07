import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  chooseCommentAnchor,
  isCommentForPage,
  isCommentOverlayElement,
  isCommentOverlayMutation,
  pinPositionForComment,
  screenForElement,
  selectorForElement,
  targetForPoint,
} from './anchors.js';
import { createGithubCommentsAdapter } from './adapters/github.js';
import { DEFAULT_COMMENT_CONFIG } from './config.js';
import {
  getGithubToken,
  getPinsHidden,
  getReviewerName,
  hasReviewerName,
  setGithubToken,
  setPinsHidden,
  setReviewerName,
} from './credentials.js';
import { isVisible } from './utils.js';

// Matches the relay's limits in comment-relay/Code.gs (3 images, 5 MB each).
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024;

// Big Retina screenshots are re-encoded as JPEG so they stay under the upload limit.
async function shrinkScreenshot(file) {
  if (file.size <= MAX_IMAGE_BYTES || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'screenshot.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

function positionPanel(clientX, clientY) {
  const gap = 12;
  const panelWidth = 336;
  const panelHeight = 300;
  let left = clientX + 16;
  if (left + panelWidth > window.innerWidth - gap) left = clientX - panelWidth - 16;
  if (left < gap) left = gap;
  let top = clientY;
  if (top + panelHeight > window.innerHeight - gap) {
    top = window.innerHeight - panelHeight - gap;
  }
  return { left, top: Math.max(gap, top) };
}

function CommentBubble({
  anchor,
  comment,
  layoutVersion,
  onClose,
  onOpenImage,
}) {
  const bubbleRef = useRef(null);
  const [position, setPosition] = useState({ left: 12, top: 12 });

  useLayoutEffect(() => {
    if (!anchor?.isConnected || !isVisible(anchor)) {
      onClose();
      return;
    }
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const anchorRect = anchor.getBoundingClientRect();
    const bubbleRect = bubble.getBoundingClientRect();
    const width = bubbleRect.width || 300;
    const height = bubbleRect.height || 100;
    let left = anchorRect.right + 8;
    if (left + width > window.innerWidth - 12) left = anchorRect.left - width - 8;
    if (left < 12) left = 12;
    let top = anchorRect.top;
    if (top + height > window.innerHeight - 12) {
      top = window.innerHeight - height - 12;
    }
    setPosition({ left, top: Math.max(12, top) });
  }, [anchor, comment, layoutVersion, onClose]);

  return (
    <div
      ref={bubbleRef}
      className="hc-cbubble"
      data-comment-id={comment.id}
      data-comment-overlay
      style={position}
    >
      <div className="hc-cb-name">{comment.name || 'Reviewer'}</div>
      {comment.target?.selector ? (
        <div className="hc-cb-ctx">{comment.target.selector}</div>
      ) : null}
      <div className="hc-cb-text">{comment.text || ''}</div>
      {comment.images?.length ? (
        <div className="hc-cb-images">
          {comment.images.map((image, index) => (
            <button
              key={`${image.url}-${index}`}
              type="button"
              className="hc-img-thumb"
              onClick={() =>
                onOpenImage(image.url, image.name || `Screenshot ${index + 1}`)
              }
            >
              <img src={image.url} alt={`Screenshot ${index + 1}`} />
            </button>
          ))}
        </div>
      ) : null}
      {comment.issueUrl ? (
        <div className="hc-cb-action">
          <a target="_blank" rel="noreferrer" href={comment.issueUrl}>
            Open GitHub issue
          </a>
        </div>
      ) : null}
    </div>
  );
}

function AnnotationPanel({
  draft,
  error,
  onCancel,
  onRemoveImage,
  onSave,
  pendingImages,
  saving,
  setText,
  text,
}) {
  const textareaRef = useRef(null);
  useEffect(() => textareaRef.current?.focus(), []);

  return (
    <div
      className="hc-ann-panel"
      data-comment-overlay
      style={positionPanel(draft.clientX, draft.clientY)}
    >
      <div className="hc-ann-sec">
        {draft.target.selector ? (
          <div className="hc-ctx-card">{draft.target.selector}</div>
        ) : null}
        {draft.target.context ? (
          <div className="hc-ctx-sub">“{draft.target.context.slice(0, 70)}”</div>
        ) : null}
      </div>
      <div className="hc-ann-sec">
        <textarea
          ref={textareaRef}
          className={`hc-ann-ta${error ? ' err' : ''}`}
          placeholder="Describe the issue or suggestion..."
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') onSave();
          }}
        />
        <div className="hc-paste-hint">
          Paste screenshots with ⌘V (Ctrl+V on Windows), up to {MAX_IMAGES}.
        </div>
        <div className="hc-previews">
          {pendingImages.map((image, index) => (
            <div className="hc-thumb" key={image.url}>
              <img src={image.url} alt={`Pending screenshot ${index + 1}`} />
              <button
                type="button"
                title="Remove image"
                onClick={() => onRemoveImage(index)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="hc-ann-foot">
        <button
          type="button"
          className="hc-ann-btn hc-ann-cancel"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="button"
          className="hc-ann-btn hc-ann-save"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Submit'}
        </button>
      </div>
    </div>
  );
}

export default function CommentOverlay({ config: configOverrides, onCommentsChange }) {
  const repository =
    configOverrides?.repository || DEFAULT_COMMENT_CONFIG.repository;
  const page = configOverrides?.page || DEFAULT_COMMENT_CONFIG.page;
  const project = configOverrides?.project || DEFAULT_COMMENT_CONFIG.project;
  const dataBranch =
    configOverrides?.dataBranch || DEFAULT_COMMENT_CONFIG.dataBranch;
  const assetDirectory =
    configOverrides?.assetDirectory || DEFAULT_COMMENT_CONFIG.assetDirectory;
  const relayUrl = configOverrides?.relayUrl ?? DEFAULT_COMMENT_CONFIG.relayUrl ?? '';
  const config = useMemo(
    () => ({ repository, page, project, dataBranch, assetDirectory, relayUrl }),
    [repository, page, project, dataBranch, assetDirectory, relayUrl],
  );
  const adapter = useMemo(() => createGithubCommentsAdapter(config), [config]);

  const [comments, setComments] = useState([]);
  const [commentMode, setCommentMode] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [nameInput, setNameInput] = useState(() => getReviewerName());
  const [highlight, setHighlight] = useState(null);
  const highlightElement = useRef(null);
  const [draft, setDraft] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [draftError, setDraftError] = useState(false);
  const [pendingImages, setPendingImages] = useState([]);
  const pendingImagesRef = useRef([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bubble, setBubble] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [toast, setToast] = useState(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const layoutFrame = useRef(null);
  const [pinsHidden, setPinsHiddenState] = useState(() => getPinsHidden());
  const pinsHiddenRef = useRef(pinsHidden);
  // Comments saved while pins are hidden stay visible so the author can see where they landed.
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  useEffect(() => {
    pinsHiddenRef.current = pinsHidden;
  }, [pinsHidden]);

  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);

  useEffect(
    () => () => {
      pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url));
    },
    [],
  );

  const showToast = useCallback((message) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    onCommentsChange?.(comments);
  }, [comments, onCommentsChange]);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = (await adapter.load()).filter(isCommentForPage);
      setComments(loaded);
      if (pinsHiddenRef.current) return;
      showToast(
        loaded.length
          ? `Loaded ${loaded.length} comment${loaded.length === 1 ? '' : 's'}`
          : 'No comments yet',
      );
    } catch (error) {
      console.warn('Could not load comments:', error);
      showToast(error.message || 'Could not load comments');
    } finally {
      setLoading(false);
    }
  }, [adapter, showToast]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const closeDraft = useCallback(() => {
    setPendingImages((images) => {
      images.forEach((image) => URL.revokeObjectURL(image.url));
      return [];
    });
    setDraft(null);
    setDraftText('');
    setDraftError(false);
    setSaving(false);
  }, []);

  const closePanels = useCallback(() => {
    closeDraft();
    setBubble(null);
  }, [closeDraft]);

  const scheduleLayout = useCallback(() => {
    if (layoutFrame.current !== null) return;
    layoutFrame.current = window.requestAnimationFrame(() => {
      layoutFrame.current = null;
      setLayoutVersion((version) => version + 1);
      const element = highlightElement.current;
      if (element && isVisible(element)) {
        const rect = element.getBoundingClientRect();
        setHighlight((current) =>
          current
            ? {
                ...current,
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              }
            : null,
        );
      }
    });
  }, []);

  useEffect(() => {
    document.addEventListener('scroll', scheduleLayout, true);
    window.addEventListener('resize', scheduleLayout);
    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => !isCommentOverlayMutation(mutation))) {
        scheduleLayout();
      }
    });
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ['class', 'style', 'open', 'data-comment-screen'],
    });
    return () => {
      document.removeEventListener('scroll', scheduleLayout, true);
      window.removeEventListener('resize', scheduleLayout);
      observer.disconnect();
      if (layoutFrame.current !== null) {
        window.cancelAnimationFrame(layoutFrame.current);
      }
    };
  }, [scheduleLayout]);

  useEffect(() => {
    document.body.classList.toggle('hc-mode', commentMode);
    if (!commentMode) {
      highlightElement.current = null;
      setHighlight(null);
    }
    return () => document.body.classList.remove('hc-mode');
  }, [commentMode]);

  useEffect(() => {
    const onMouseMove = (event) => {
      if (!commentMode || isCommentOverlayElement(event.target)) {
        highlightElement.current = null;
        setHighlight(null);
        return;
      }
      const element = chooseCommentAnchor(
        document.elementFromPoint(event.clientX, event.clientY),
      );
      if (!element || !isVisible(element)) return;
      const rect = element.getBoundingClientRect();
      highlightElement.current = element;
      setHighlight({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        label: selectorForElement(element) || element.tagName.toLowerCase(),
      });
    };

    const onDocumentClick = (event) => {
      if (isCommentOverlayElement(event.target)) return;
      if (!commentMode) {
        setBubble(null);
        if (draft) closeDraft();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      const anchor = chooseCommentAnchor(
        document.elementFromPoint(event.clientX, event.clientY),
      );
      setCommentMode(false);
      if (!anchor) return;
      setBubble(null);
      setDraft({
        anchor,
        clientX: event.clientX,
        clientY: event.clientY,
        screen: screenForElement(anchor),
        target: targetForPoint(anchor, event.clientX, event.clientY),
      });
      setDraftText('');
      setDraftError(false);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('click', onDocumentClick, true);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('click', onDocumentClick, true);
    };
  }, [closeDraft, commentMode, draft]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (saving && draft) {
        event.preventDefault();
        return;
      }
      if (tokenModalOpen) {
        setTokenModalOpen(false);
      } else if (imagePreview) {
        setImagePreview(null);
      } else if (draft || bubble) {
        closePanels();
      } else if (commentMode) {
        setCommentMode(false);
      } else return;
      event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [bubble, closePanels, commentMode, draft, imagePreview, saving, tokenModalOpen]);

  const beginCommentMode = useCallback(() => {
    if (commentMode) {
      setCommentMode(false);
      closePanels();
      return;
    }
    // Relay: only a name is needed. Otherwise the reviewer pastes a GitHub token.
    const needsSetup = relayUrl ? !hasReviewerName() : !getGithubToken();
    if (needsSetup) {
      setTokenInput('');
      setNameInput(hasReviewerName() ? getReviewerName() : '');
      setTokenModalOpen(true);
      return;
    }
    closePanels();
    setCommentMode(true);
  }, [closePanels, commentMode, relayUrl]);

  const saveCredentials = useCallback(
    (event) => {
      event.preventDefault();
      if (relayUrl) {
        if (!nameInput.trim()) {
          showToast('Please enter your name or email first.');
          return;
        }
      } else {
        if (!tokenInput.trim()) {
          showToast('Please paste your GitHub token first.');
          return;
        }
        setGithubToken(tokenInput);
      }
      setReviewerName(nameInput);
      setTokenModalOpen(false);
      closePanels();
      setCommentMode(true);
    },
    [closePanels, nameInput, relayUrl, showToast, tokenInput],
  );

  const addClipboardImages = useCallback(
    async (event) => {
      // Read the clipboard synchronously; it is gone after the first await.
      const files = [...(event.clipboardData?.items || [])]
        .filter((item) => item.type?.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (!files.length) return;
      event.preventDefault();
      const room = MAX_IMAGES - pendingImagesRef.current.length;
      if (room <= 0) {
        showToast(`Up to ${MAX_IMAGES} screenshots per comment.`);
        return;
      }
      if (files.length > room) showToast(`Added ${room} of ${files.length} screenshots (max ${MAX_IMAGES}).`);
      const ready = await Promise.all(files.slice(0, room).map(shrinkScreenshot));
      setPendingImages((images) => [
        ...images,
        ...ready
          .slice(0, Math.max(0, MAX_IMAGES - images.length))
          .map((file) => ({ file, url: URL.createObjectURL(file) })),
      ]);
    },
    [showToast],
  );

  // ⌘V attaches screenshots whenever the comment box is open, wherever focus is.
  useEffect(() => {
    if (!draft) return undefined;
    document.addEventListener('paste', addClipboardImages);
    return () => document.removeEventListener('paste', addClipboardImages);
  }, [addClipboardImages, draft]);

  const removePendingImage = useCallback((index) => {
    setPendingImages((images) => {
      const next = [...images];
      const [removed] = next.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.url);
      return next;
    });
  }, []);

  const saveComment = useCallback(async () => {
    const trimmedText = draftText.trim();
    if (!draft || (!trimmedText && !pendingImages.length)) {
      setDraftError(true);
      return;
    }
    setSaving(true);
    setDraftError(false);
    const meta = {
      version: 4,
      project,
      page,
      screen: draft.screen,
      name: getReviewerName(),
      comment: trimmedText,
      target: draft.target,
      images: [],
      viewport: { width: window.innerWidth, height: window.innerHeight },
      docSize: {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      },
      createdAt: new Date().toISOString(),
    };
    try {
      const saved = await adapter.save(meta, pendingImages);
      setComments((existing) => [...existing, saved]);
      if (pinsHiddenRef.current) {
        setRevealedIds((ids) => new Set(ids).add(saved.id));
      }
      closeDraft();
      showToast('Comment saved');
    } catch (error) {
      setSaving(false);
      showToast(error.message || 'Could not save comment');
    }
  }, [adapter, closeDraft, draft, draftText, page, pendingImages, project, showToast]);

  const togglePins = useCallback(() => {
    const next = !pinsHidden;
    setPinsHidden(next);
    setPinsHiddenState(next);
    setRevealedIds(new Set());
    setBubble(null);
    showToast(next ? 'Comments hidden. You can still add comments.' : 'Comments shown');
  }, [pinsHidden, showToast]);

  return (
    <div id="hc-comment-overlay-root" data-comment-overlay>
      <div id="hc-fab">
        {pinsHidden ? null : (
          <button
            type="button"
            id="hc-refresh-btn"
            onClick={loadComments}
            disabled={loading}
          >
            {loading ? '↺ Loading…' : '↺ Refresh'}
          </button>
        )}
        <button
          type="button"
          id="hc-pins-btn"
          aria-pressed={pinsHidden}
          onClick={togglePins}
        >
          {pinsHidden ? 'Show comments' : 'Hide comments'}
        </button>
        <button
          type="button"
          id="hc-add-btn"
          className={commentMode ? 'hc-on' : ''}
          onClick={beginCommentMode}
        >
          {commentMode ? 'Click to comment' : 'Add comment'}
        </button>
      </div>

      {highlight ? (
        <>
          <div
            id="hc-highlight"
            style={{
              display: 'block',
              left: highlight.left,
              top: highlight.top,
              width: highlight.width,
              height: highlight.height,
            }}
          />
          <div
            id="hc-highlight-label"
            style={{
              display: 'block',
              left: Math.max(8, highlight.left),
              top:
                highlight.top < 20
                  ? highlight.top + highlight.height + 5
                  : highlight.top - 18,
            }}
          >
            {highlight.label}
          </div>
        </>
      ) : null}

      <div id="hc-pin-layer">
        {comments.map((comment, index) => {
          if (pinsHidden && !revealedIds.has(comment.id)) return null;
          // layoutVersion intentionally makes positions refresh after product DOM mutations.
          void layoutVersion;
          const position = pinPositionForComment(comment);
          return (
            <div
              key={comment.id}
              className="hc-pin"
              data-comment-id={comment.id}
              style={{
                left: position.x,
                top: position.y,
                display: position.visible ? undefined : 'none',
              }}
            >
              <button
                type="button"
                className="hc-pin-btn"
                title={`${comment.name || 'Reviewer'}: ${comment.text || ''}`}
                onClick={(event) => {
                  event.stopPropagation();
                  const anchor = event.currentTarget;
                  setBubble((current) =>
                    current?.comment.id === comment.id
                      ? null
                      : { comment, anchor },
                  );
                }}
              >
                {index + 1}
              </button>
            </div>
          );
        })}
      </div>

      {draft ? (
        <AnnotationPanel
          draft={draft}
          error={draftError}
          onCancel={closeDraft}
          onRemoveImage={removePendingImage}
          onSave={saveComment}
          pendingImages={pendingImages}
          saving={saving}
          setText={setDraftText}
          text={draftText}
        />
      ) : null}

      {bubble ? (
        <CommentBubble
          anchor={bubble.anchor}
          comment={bubble.comment}
          layoutVersion={layoutVersion}
          onClose={() => setBubble(null)}
          onOpenImage={(url, name) => setImagePreview({ url, name })}
        />
      ) : null}

      {imagePreview ? (
        <div
          className="hc-img-modal"
          data-comment-overlay
          onClick={(event) => {
            if (event.target === event.currentTarget) setImagePreview(null);
          }}
        >
          <div className="hc-img-box">
            <div className="hc-img-top">
              <span>{imagePreview.name || 'Screenshot'}</span>
              <div>
                <a href={imagePreview.url} target="_blank" rel="noreferrer">
                  Open original
                </a>{' '}
                <button
                  className="hc-img-close"
                  type="button"
                  title="Close"
                  onClick={() => setImagePreview(null)}
                >
                  ×
                </button>
              </div>
            </div>
            <img
              src={imagePreview.url}
              alt={imagePreview.name || 'Screenshot'}
            />
          </div>
        </div>
      ) : null}

      {tokenModalOpen ? (
        <div id="hc-modal" className="open" data-comment-overlay>
          <form id="hc-modal-box" onSubmit={saveCredentials}>
            {relayUrl ? (
              <>
                <h3>Who is commenting?</h3>
                <p>Enter your name or email so Gal knows who left each comment.</p>
              </>
            ) : (
              <>
                <h3>🔑 One-time GitHub setup</h3>
                <p>
                  Please paste the GitHub token Gal sent you. It needs Issues write +
                  Contents write for this repo.
                </p>
                <input
                  id="hc-tok"
                  type="password"
                  placeholder="Paste token here (stays in your browser only)"
                  value={tokenInput}
                  onChange={(event) => setTokenInput(event.target.value)}
                  autoFocus
                />
              </>
            )}
            <input
              id="hc-nam"
              type="text"
              placeholder={relayUrl ? 'Full name or email' : 'Your name (e.g. Gal, Roy, Kobi)'}
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              autoFocus={Boolean(relayUrl)}
              maxLength={80}
            />
            <div className="hc-modal-btns">
              <button
                type="button"
                className="hc-btn-s"
                onClick={() => setTokenModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="hc-btn-p">
                Save &amp; continue
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {toast ? <div id="hc-toast">{toast.message}</div> : null}
    </div>
  );
}
