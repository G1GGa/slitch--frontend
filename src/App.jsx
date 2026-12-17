import { useEffect, useMemo, useRef, useState } from 'react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

function formatCurrency(amount) {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function fileToBase64(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read media file'));
    reader.readAsDataURL(fileOrBlob);
  });
}

const MAJOR_GAMES = [
  { id: 'CS2', name: 'CS2', code: 'CS', genre: 'Tactical FPS' },
  { id: 'Valorant', name: 'Valorant', code: 'VL', genre: 'Tactical FPS' },
  { id: 'League of Legends', name: 'League of Legends', code: 'LL', genre: 'MOBA' },
  { id: 'Dota 2', name: 'Dota 2', code: 'D2', genre: 'MOBA' },
  { id: 'Fortnite', name: 'Fortnite', code: 'FN', genre: 'Battle Royale' },
  { id: 'Apex Legends', name: 'Apex Legends', code: 'AX', genre: 'Battle Royale' },
  { id: 'PUBG', name: 'PUBG', code: 'PB', genre: 'Battle Royale' },
  { id: 'Call of Duty: Warzone', name: 'Call of Duty: Warzone', code: 'WZ', genre: 'Battle Royale / FPS' },
  { id: 'Overwatch 2', name: 'Overwatch 2', code: 'OW', genre: 'Hero Shooter' },
  { id: 'Rainbow Six Siege', name: 'Rainbow Six Siege', code: 'R6', genre: 'Tactical FPS' },
  { id: 'GTA V', name: 'GTA V', code: 'G5', genre: 'Open World' },
  { id: 'Minecraft', name: 'Minecraft', code: 'MC', genre: 'Sandbox' },
  { id: 'EA FC 25', name: 'EA FC 25', code: 'FC', genre: 'Sports' },
  { id: 'Rocket League', name: 'Rocket League', code: 'RL', genre: 'Sports / Action' },
  { id: 'Stronghold', name: 'Stronghold', code: 'SH', genre: 'Strategy' },
  { id: 'Crusader Kings 2', name: 'Crusader Kings 2', code: 'CK', genre: 'Grand Strategy' },
  { id: 'Age of Empires IV', name: 'Age of Empires IV', code: 'A4', genre: 'RTS Strategy' },
  { id: 'World of Warcraft', name: 'World of Warcraft', code: 'WW', genre: 'MMORPG' },
  { id: 'Escape from Tarkov', name: 'Escape from Tarkov', code: 'ET', genre: 'Extraction Shooter' },
  { id: 'Rust', name: 'Rust', code: 'RS', genre: 'Survival' },
  { id: 'Other Games', name: 'Other Games', code: 'OT', genre: 'Custom / Any Game' },
];

const CONTEXT_EXPANSIONS = {
  live: ['live', 'stream', 'streaming', 'broadcast', 'now'],
  stream: ['live', 'stream', 'streaming', 'broadcast'],
  strategy: ['strategy', 'castle', 'defense', 'siege', 'tactical', 'stronghold', 'crusader'],
  tactical: ['tactical', 'clutch', 'ace', 'fps', 'cs2', 'valorant'],
  winner: ['winner', 'winning', 'top', 'best', 'champion', 'votes'],
  clip: ['highlights', 'ace', 'clutch', 'video', 'montage'],
};

function expandQueryWithContext(rawQuery) {
  const clean = rawQuery.trim().toLowerCase();
  if (!clean) return { terms: [], detectedIntents: [] };

  const words = clean.split(/\s+/);
  const terms = new Set(words);
  const detectedIntents = new Set();

  for (const word of words) {
    if (CONTEXT_EXPANSIONS[word]) {
      detectedIntents.add(word);
      for (const related of CONTEXT_EXPANSIONS[word]) {
        terms.add(related);
      }
    }
  }

  return {
    terms: Array.from(terms),
    detectedIntents: Array.from(detectedIntents),
  };
}

function scorePostWithAlgorithm(post, terms, interestMap, votedIds, likedIds) {
  const gameKey = (post.game || '').toLowerCase();
  const authorKey = (post.author || '').toLowerCase();
  const postTags = (post.tags || []).map((t) => String(t).toLowerCase());

  let algoScore =
    Number(post.votes || 0) * 0.35 +
    Number(post.reactions || 0) * 0.25 +
    (post.isWinner ? 15 : 0);

  algoScore += (interestMap.games[gameKey] || 0) * 14;
  algoScore += (interestMap.authors[authorKey] || 0) * 10;
  for (const tag of postTags) {
    algoScore += (interestMap.tags[tag] || 0) * 8;
  }

  if (votedIds.includes(post.id)) algoScore += 12;
  if (likedIds.includes(post.id)) algoScore += 10;

  if (terms.length === 0) {
    return { matched: true, score: algoScore };
  }

  const searchableText = [
    post.title,
    post.author,
    post.game,
    post.type,
    ...(post.tags || []),
    ...(post.comments || []).map((c) => c.text),
  ]
    .join(' ')
    .toLowerCase();

  let searchHits = 0;
  for (const term of terms) {
    if (searchableText.includes(term)) {
      searchHits += 1;
      algoScore += 25;
    }
  }

  return {
    matched: searchHits > 0,
    score: algoScore,
  };
}

function MessengerIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5C6.48 2.5 2 6.67 2 11.8c0 2.93 1.46 5.54 3.74 7.24V22l3.43-1.88c.9.25 1.85.38 2.83.38 5.52 0 10-4.17 10-9.3S17.52 2.5 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 14.1l3.15-3.35 2.45 2.15 3.8-3.2-3.15 3.35-2.45-2.15-3.8 3.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPaypalEmail, setAuthPaypalEmail] = useState('');
  const [authInitialRole, setAuthInitialRole] = useState('creator');
  const [authError, setAuthError] = useState('');

  const [boundPaypal, setBoundPaypal] = useState('');
  const [paypalInput, setPaypalInput] = useState('');
  const [paypalNotice, setPaypalNotice] = useState('');

  const [newTourGameChoice, setNewTourGameChoice] = useState('CS2');
  const [customTourGame, setCustomTourGame] = useState('');
  const [newTourTitle, setNewTourTitle] = useState('');
  const [newTourPrize, setNewTourPrize] = useState('500');
  const [newTourDeadline, setNewTourDeadline] = useState('Ends in 5 days');
  const [pendingOrder, setPendingOrder] = useState(null);
  const [tourNotice, setTourNotice] = useState('');

  // Upload from desktop OR stream live on site (no external URL input)
  const [entryType, setEntryType] = useState('VIDEO');
  const [sourceMode, setSourceMode] = useState('upload'); // 'upload' | 'stream'
  const [selectedVideoFile, setSelectedVideoFile] = useState(null);
  const [uploadedMediaUrl, setUploadedMediaUrl] = useState('');
  const [uploadedMediaKind, setUploadedMediaKind] = useState('none');
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  // Browser live camera / screen stream state
  const livePreviewRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const [streamActive, setStreamActive] = useState(false);
  const [isRecordingStream, setIsRecordingStream] = useState(false);

  const [entryTitle, setEntryTitle] = useState('');
  const [entryGameChoice, setEntryGameChoice] = useState('Other Games');
  const [entryCustomGame, setEntryCustomGame] = useState('');
  const [entryPaypal, setEntryPaypal] = useState('');
  const [entryNotice, setEntryNotice] = useState('');

  const [interestMap, setInterestMap] = useState({
    games: {},
    authors: {},
    tags: {},
  });

  const recordPostAffinity = (post, weight = 1) => {
    if (!post) return;
    const gameKey = String(post.game || '').toLowerCase();
    const authorKey = String(post.author || '').toLowerCase();
    const postTags = (post.tags || []).map((t) => String(t).toLowerCase());

    setInterestMap((prev) => {
      const nextGames = { ...prev.games };
      const nextAuthors = { ...prev.authors };
      const nextTags = { ...prev.tags };

      if (gameKey) nextGames[gameKey] = (nextGames[gameKey] || 0) + weight;
      if (authorKey) nextAuthors[authorKey] = (nextAuthors[authorKey] || 0) + weight;
      for (const tag of postTags) {
        nextTags[tag] = (nextTags[tag] || 0) + weight;
      }

      return { games: nextGames, authors: nextAuthors, tags: nextTags };
    });
  };

  const [role, setRole] = useState('creator');
  const [dbTournaments, setDbTournaments] = useState([]);
  const [friendsTabSearch, setFriendsTabSearch] = useState('');
  const [activeNav, setActiveNav] = useState('feed');
  const [posts, setPosts] = useState([]);
  const [votedIds, setVotedIds] = useState([]);
  const [likedIds, setLikedIds] = useState([]);
  const [commentDrafts, setCommentDrafts] = useState({});

  const [aiQuery, setAiQuery] = useState('');
  const [isAiSearching, setIsAiSearching] = useState(false);

  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [friendSuggestions, setFriendSuggestions] = useState([]);
  const [sentRequestIds, setSentRequestIds] = useState([]);
  const [newFriendName, setNewFriendName] = useState('');

  const [selectedFriend, setSelectedFriend] = useState('Community');
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([]);

  const [selectedGameFilter, setSelectedGameFilter] = useState('ALL');
  const [gameSearchQuery, setGameSearchQuery] = useState('');
  const [sponsorFilter, setSponsorFilter] = useState('ALL');
  const [activeFeedTab, setActiveFeedTab] = useState('for_you');

  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [messengerOpen, setMessengerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInitialData() {
      try {
        const [postsRes, tourRes] = await Promise.all([
          fetch(`${API_BASE}/posts`),
          fetch(`${API_BASE}/tournaments`),
        ]);
        if (!active) return;

        if (postsRes.ok) {
          const postsJson = await postsRes.json();
          if (Array.isArray(postsJson.posts)) {
            setPosts(postsJson.posts);
          }
        }
        if (tourRes.ok) {
          const tourJson = await tourRes.json();
          if (Array.isArray(tourJson.tournaments)) {
            setDbTournaments(tourJson.tournaments);
          }
        }
      } catch {
        // Backend unreachable during initial boot
      }
    }
    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    async function loadSocial() {
      try {
        const res = await fetch(
          `${API_BASE}/social?user=${encodeURIComponent(currentUser.username)}`
        );
        if (!res.ok || !active) return;
        const data = await res.json();
        if (Array.isArray(data.friends)) setFriends(data.friends);
        if (Array.isArray(data.requests)) setFriendRequests(data.requests);
        if (Array.isArray(data.suggestions)) setFriendSuggestions(data.suggestions);
        if (Array.isArray(data.messages)) setMessages(data.messages);
      } catch {
        // Ignore transient network errors
      }
    }
    loadSocial();
    return () => {
      active = false;
    };
  }, [currentUser]);

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopBrowserStream = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore recorder stop errors
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (livePreviewRef.current) {
      livePreviewRef.current.srcObject = null;
    }
    setStreamActive(false);
    setIsRecordingStream(false);
  };

  const startLiveStreamMode = async (mode = 'camera') => {
    setEntryNotice('');
    stopBrowserStream();

    try {
      const stream =
        mode === 'screen'
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

      mediaStreamRef.current = stream;
      setStreamActive(true);
      setEntryType('LIVE');

      setTimeout(() => {
        if (livePreviewRef.current) {
          livePreviewRef.current.srcObject = stream;
          livePreviewRef.current.play().catch(() => {});
        }
      }, 50);

      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        if (blob.size === 0) return;
        setIsUploadingMedia(true);
        try {
          const base64Data = await fileToBase64(blob);
          const res = await fetch(`${API_BASE}/upload-video`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: `live-stream-${Date.now()}.webm`,
              mimeType: 'video/webm',
              base64Data,
            }),
          });
          const data = await res.json();
          if (res.ok && data.mediaUrl) {
            setUploadedMediaUrl(data.mediaUrl);
            setUploadedMediaKind('live_stream');
            setEntryNotice('Live stream recorded and uploaded. Click Publish Post to share in feed.');
          } else {
            setEntryNotice(data.error || 'Failed to upload recorded stream.');
          }
        } catch {
          setEntryNotice('Network error while uploading stream.');
        } finally {
          setIsUploadingMedia(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsRecordingStream(true);
      setEntryNotice(
        mode === 'screen'
          ? 'Screen stream started and recording. Click Stop Stream to upload & publish.'
          : 'Camera live stream started and recording. Click Stop Stream to upload & publish.'
      );
    } catch {
      setEntryNotice('Camera or screen permission was denied or unavailable in this browser.');
    }
  };

  const handleDesktopFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedVideoFile(file);
    setEntryNotice('');
    setIsUploadingMedia(true);

    try {
      const base64Data = await fileToBase64(file);
      const res = await fetch(`${API_BASE}/upload-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'video/mp4',
          base64Data,
        }),
      });
      const data = await res.json();
      if (res.ok && data.mediaUrl) {
        setUploadedMediaUrl(data.mediaUrl);
        setUploadedMediaKind('file');
        setEntryNotice(`Uploaded "${file.name}". Ready to publish.`);
      } else {
        setEntryNotice(data.error || 'Video upload failed.');
      }
    } catch {
      setEntryNotice('Network error while uploading video from computer.');
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const openAuth = (mode = 'register', desiredRole = null) => {
    setAuthMode(mode);
    if (desiredRole) setAuthInitialRole(desiredRole);
    setAuthError('');
    setAuthModalOpen(true);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    const cleanName = authName.trim() || (authEmail.trim() ? authEmail.trim().split('@')[0] : '');
    const cleanEmail = authEmail.trim();

    if (!cleanEmail || (authMode === 'register' && !cleanName)) {
      setAuthError('Please enter your name and email.');
      return;
    }

    try {
      const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        authMode === 'register'
          ? {
              username: cleanName,
              email: cleanEmail,
              paypalEmail: authPaypalEmail.trim(),
              activeRole: authInitialRole,
            }
          : {
              email: cleanEmail,
              username: cleanName,
            };

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.user) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }

      setCurrentUser(data.user);
      setRole(data.user.active_role === 'sponsor' ? 'sponsor' : 'creator');
      if (data.user.paypal_email) {
        setBoundPaypal(data.user.paypal_email);
        setEntryPaypal(data.user.paypal_email);
      }
      setAuthModalOpen(false);
    } catch {
      setAuthError('Could not connect to backend server.');
    }
  };

  const handleLogout = () => {
    stopBrowserStream();
    setCurrentUser(null);
    setBoundPaypal('');
    setPaypalInput('');
    setEntryPaypal('');
    setMessengerOpen(false);
    setActiveNav('feed');
  };

  const handleBindPaypal = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const clean = paypalInput.trim();
    if (!clean || !clean.includes('@')) {
      setPaypalNotice('Please enter a valid PayPal email address.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/profile/paypal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          email: currentUser.email,
          username: currentUser.username,
          paypalEmail: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPaypalNotice(data.error || 'Failed to save PayPal email.');
        return;
      }
      setBoundPaypal(clean);
      setEntryPaypal(clean);
      setPaypalInput('');
      setPaypalNotice(`PayPal account linked: ${clean}`);
    } catch {
      setPaypalNotice('Network error while saving PayPal account.');
    }
  };

  const handleCreateTournamentOrder = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register', 'sponsor');
      return;
    }

    const prizeNum = Number(newTourPrize);
    const resolvedGame =
      newTourGameChoice === 'Other Games'
        ? customTourGame.trim() || 'Other Games'
        : newTourGameChoice;

    if (!newTourTitle.trim() || !Number.isFinite(prizeNum) || prizeNum <= 0) {
      setTourNotice('Enter a tournament title and valid prize pool amount.');
      return;
    }

    setTourNotice('Creating PayPal order...');
    try {
      const res = await fetch(`${API_BASE}/tournaments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameName: resolvedGame,
          title: newTourTitle.trim(),
          sponsorName: currentUser.username,
          creatorEmail: currentUser.email,
          sponsorPaypalEmail: boundPaypal || currentUser.email,
          prizeAmount: prizeNum,
          deadline: newTourDeadline.trim() || 'Ends in 5 days',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTourNotice(data.error || 'Failed to create PayPal order.');
        return;
      }

      setPendingOrder(data);
      if (data.tournament) {
        setDbTournaments((prev) => [data.tournament, ...prev]);
      }
      setNewTourTitle('');
      setCustomTourGame('');
      setTourNotice('PayPal order created. Approve payment in PayPal and click Confirm Payment.');
    } catch {
      setTourNotice('Network error creating PayPal order.');
    }
  };

  const handleCaptureTournamentOrder = async (tour) => {
    if (!tour) return;
    setTourNotice('Confirming PayPal payment...');
    try {
      const res = await fetch(`${API_BASE}/tournaments/${tour.id}/capture-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: tour.paypal_order_id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTourNotice(data.error || 'Payment capture failed.');
        return;
      }

      setDbTournaments((prev) =>
        prev.map((item) => (item.id === tour.id ? data.tournament : item))
      );
      setPendingOrder(null);
      setTourNotice('Tournament funded and LIVE!');
    } catch {
      setTourNotice('Network error confirming PayPal payment.');
    }
  };

  const handlePayoutWinner = async (tour) => {
    if (!tour) return;
    const gamePosts = posts.filter(
      (p) => (p.game || '').toLowerCase() === (tour.game_name || '').toLowerCase()
    );
    const topPost = [...gamePosts].sort((a, b) => Number(b.votes || 0) - Number(a.votes || 0))[0];

    if (!topPost) {
      setTourNotice('No participant video/stream entry found for this game yet.');
      return;
    }

    const winnerEmail = topPost.participant_paypal || '';
    if (!winnerEmail) {
      setTourNotice(`Top entry "${topPost.author}" has no linked PayPal email.`);
      return;
    }

    setTourNotice(`Sending PayPal payout to ${topPost.author} (${winnerEmail})...`);
    try {
      const res = await fetch(`${API_BASE}/tournaments/${tour.id}/payout-winner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winnerParticipant: topPost.author,
          winnerPaypalEmail: winnerEmail,
          prizeAmount: tour.prize_amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTourNotice(data.error || 'Payout failed.');
        return;
      }

      setDbTournaments((prev) =>
        prev.map((item) => (item.id === tour.id ? data.tournament : item))
      );
      setPosts((prev) =>
        prev.map((p) => (p.id === topPost.id ? { ...p, isWinner: true } : p))
      );
      setTourNotice(`Prize paid out to ${topPost.author}! Batch: ${data.payoutBatchId}`);
    } catch {
      setTourNotice('Network error sending PayPal payout.');
    }
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register', 'creator');
      return;
    }

    if (isRecordingStream && recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      setIsRecordingStream(false);
    }

    if (isUploadingMedia) {
      setEntryNotice('Please wait until video/stream upload finishes.');
      return;
    }

    if (!uploadedMediaUrl) {
      setEntryNotice('Please upload a video from your computer or start a live stream on site first.');
      return;
    }

    const resolvedGame =
      entryGameChoice === 'Other Games'
        ? entryCustomGame.trim() || 'Other Games'
        : entryGameChoice;

    if (!entryTitle.trim()) {
      setEntryNotice('Please enter a title for your video or live stream.');
      return;
    }

    const resolvedPaypal = entryPaypal.trim() || boundPaypal || currentUser.paypal_email || '';

    try {
      const res = await fetch(`${API_BASE}/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: currentUser.username,
          participantPaypal: resolvedPaypal,
          game: resolvedGame,
          type: entryType,
          title: entryTitle.trim(),
          mediaUrl: uploadedMediaUrl,
          mediaKind: uploadedMediaKind,
          tags: [resolvedGame.toLowerCase(), entryType.toLowerCase(), uploadedMediaKind],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.post) {
        setEntryNotice(data.error || 'Failed to publish post.');
        return;
      }

      setPosts((prev) => [data.post, ...prev]);
      setEntryTitle('');
      setEntryCustomGame('');
      setSelectedVideoFile(null);
      setUploadedMediaUrl('');
      setUploadedMediaKind('none');
      stopBrowserStream();
      setEntryNotice('Published to feed!');
    } catch {
      setEntryNotice('Network error while publishing post.');
    }
  };

  const handleToggleVote = async (post) => {
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const alreadyVoted = votedIds.includes(post.id);
    const delta = alreadyVoted ? -1 : 1;

    setVotedIds((prev) =>
      alreadyVoted ? prev.filter((id) => id !== post.id) : [...prev, post.id]
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, votes: Math.max(0, Number(p.votes || 0) + delta) } : p
      )
    );
    recordPostAffinity(post, alreadyVoted ? -1 : 2);

    try {
      await fetch(`${API_BASE}/posts/${post.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta }),
      });
    } catch {
      // Optimistic UI state kept
    }
  };

  const handleToggleReact = async (post) => {
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const alreadyLiked = likedIds.includes(post.id);
    const delta = alreadyLiked ? -1 : 1;

    setLikedIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== post.id) : [...prev, post.id]
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, reactions: Math.max(0, Number(p.reactions || 0) + delta) }
          : p
      )
    );
    recordPostAffinity(post, alreadyLiked ? -1 : 1.5);

    try {
      await fetch(`${API_BASE}/posts/${post.id}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta }),
      });
    } catch {
      // Optimistic UI state kept
    }
  };

  const handleAddComment = async (e, post) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const draftText = (commentDrafts[post.id] || '').trim();
    if (!draftText) return;

    try {
      const res = await fetch(`${API_BASE}/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: currentUser.username,
          text: draftText,
        }),
      });
      const data = await res.json();
      const createdComment = data.comment || {
        id: String(Date.now()),
        author: currentUser.username,
        text: draftText,
      };

      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, comments: [...(p.comments || []), createdComment] }
            : p
        )
      );
      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
      recordPostAffinity(post, 2);
    } catch {
      // Ignore comment error
    }
  };

  const handleAiSearchSubmit = (e) => {
    e.preventDefault();
    setIsAiSearching(true);
    setTimeout(() => setIsAiSearching(false), 180);
  };

  const handleSendFriendRequest = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const targetName = newFriendName.trim();
    if (!targetName) return;

    try {
      const res = await fetch(`${API_BASE}/friends/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: currentUser.username,
          recipientName: targetName,
        }),
      });
      if (res.ok) {
        setSentRequestIds((prev) => [...prev, targetName]);
        setNewFriendName('');
      }
    } catch {
      // Ignore error
    }
  };

  const handleRespondFriendRequest = async (requestId, action) => {
    try {
      const res = await fetch(`${API_BASE}/friends/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      if (res.ok) {
        const targetReq = friendRequests.find((r) => r.id === requestId);
        setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
        if (action === 'accept' && targetReq) {
          setFriends((prev) => [...prev, { id: targetReq.id, name: targetReq.name, online: true }]);
        }
      }
    } catch {
      // Ignore error
    }
  };

  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth('register');
      return;
    }
    const cleanText = chatInput.trim();
    if (!cleanText) return;

    try {
      const res = await fetch(`${API_BASE}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: currentUser.username,
          recipientName: selectedFriend,
          text: cleanText,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          data.message || { id: String(Date.now()), sender: 'me', text: cleanText },
        ]);
        setChatInput('');
      }
    } catch {
      // Ignore error
    }
  };

  const activeTournaments = useMemo(() => {
    return dbTournaments.map((t) => {
      const gross = Number(t.prize_amount || 0);
      const feeRate = Number(t.platform_fee_rate ?? 0.01);
      const fee = Number((gross * feeRate).toFixed(2));
      const net = Number((gross - fee).toFixed(2));
      return {
        ...t,
        game: t.game_name,
        sponsor: t.sponsor_name,
        prizePool: gross,
        platformFee: fee,
        netPrizePool: net,
        entries: Number(t.entries_count || 0),
        status: t.status || 'OPEN',
        deadline: t.deadline || 'Ends in 5 days',
      };
    });
  }, [dbTournaments]);

  const filteredGames = useMemo(() => {
    const q = gameSearchQuery.trim().toLowerCase();
    if (!q) return MAJOR_GAMES;
    return MAJOR_GAMES.filter(
      (g) => g.name.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q)
    );
  }, [gameSearchQuery]);

  const { terms: searchTerms, detectedIntents } = useMemo(
    () => expandQueryWithContext(aiQuery),
    [aiQuery]
  );

  const visiblePosts = useMemo(() => {
    const scored = posts
      .filter((post) => {
        if (selectedGameFilter !== 'ALL') {
          if (selectedGameFilter === 'Other Games') {
            const isMajor = MAJOR_GAMES.some(
              (g) => g.id !== 'Other Games' && g.name.toLowerCase() === (post.game || '').toLowerCase()
            );
            if (isMajor) return false;
          } else if ((post.game || '').toLowerCase() !== selectedGameFilter.toLowerCase()) {
            return false;
          }
        }
        if (activeFeedTab === 'live' && post.type !== 'LIVE') return false;
        if (activeFeedTab === 'winners' && !post.isWinner) return false;
        return true;
      })
      .map((post) => {
        const result = scorePostWithAlgorithm(
          post,
          searchTerms,
          interestMap,
          votedIds,
          likedIds
        );
        return { post, ...result };
      })
      .filter((item) => item.matched);

    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.post);
  }, [posts, selectedGameFilter, activeFeedTab, searchTerms, interestMap, votedIds, likedIds]);

  const visibleTournaments = useMemo(() => {
    return activeTournaments.filter((t) => {
      if (selectedGameFilter !== 'ALL') {
        if (selectedGameFilter === 'Other Games') {
          const isMajor = MAJOR_GAMES.some(
            (g) => g.id !== 'Other Games' && g.name.toLowerCase() === (t.game || '').toLowerCase()
          );
          if (isMajor) return false;
        } else if ((t.game || '').toLowerCase() !== selectedGameFilter.toLowerCase()) {
          return false;
        }
      }
      if (sponsorFilter !== 'ALL' && t.sponsor !== sponsorFilter) return false;
      return true;
    });
  }, [activeTournaments, selectedGameFilter, sponsorFilter]);

  const uniqueSponsors = useMemo(() => {
    return Array.from(new Set(activeTournaments.map((t) => t.sponsor).filter(Boolean)));
  }, [activeTournaments]);

  const filteredFriends = useMemo(() => {
    const q = friendsTabSearch.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => f.name.toLowerCase().includes(q));
  }, [friends, friendsTabSearch]);

  const topInterestTags = useMemo(() => {
    const entries = [
      ...Object.entries(interestMap.games).map(([k, v]) => [`game:${k}`, v]),
      ...Object.entries(interestMap.tags).map(([k, v]) => [`#${k}`, v]),
    ];
    return entries
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([label]) => label);
  }, [interestMap]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              setActiveNav('feed');
              setSelectedGameFilter('ALL');
              setActiveFeedTab('for_you');
            }}
          >
            <span className="brand-mark">SL</span>
            <span className="brand-name">Slitch</span>
          </button>

          <nav className="top-nav">
            <button
              type="button"
              className={`nav-pill ${activeNav === 'feed' ? 'active' : ''}`}
              onClick={() => setActiveNav('feed')}
            >
              Feed &amp; Streams
            </button>
            <button
              type="button"
              className={`nav-pill ${activeNav === 'tournaments' ? 'active' : ''}`}
              onClick={() => setActiveNav('tournaments')}
            >
              Tournaments
            </button>
            <button
              type="button"
              className={`nav-pill ${activeNav === 'paypal' ? 'active' : ''}`}
              onClick={() => setActiveNav('paypal')}
            >
              PayPal &amp; Prizes
            </button>
            {currentUser && (
              <button
                type="button"
                className={`nav-pill ${activeNav === 'friends' ? 'active' : ''}`}
                onClick={() => setActiveNav('friends')}
              >
                Friends ({friends.length})
              </button>
            )}
          </nav>
        </div>

        <form className="ai-search-form" onSubmit={handleAiSearchSubmit}>
          <input
            type="text"
            className="ai-search-input"
            placeholder="AI Feed Search: e.g. live stream, strategy, clutch..."
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
          />
          <button type="submit" className="ai-search-btn">
            {isAiSearching ? 'Ranking...' : 'AI Rank'}
          </button>
        </form>

        <div className="topbar-right">
          {currentUser ? (
            <>
              <button
                type="button"
                className="icon-msg-btn"
                title="Open Messenger"
                onClick={() => setMessengerOpen((prev) => !prev)}
              >
                <MessengerIcon size={18} />
              </button>
              <span className="user-chip">@{currentUser.username}</span>
              <button type="button" className="secondary-btn" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => openAuth('login')}
              >
                Log In
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => openAuth('register')}
              >
                Register
              </button>
            </>
          )}
        </div>
      </header>

      <div className="main-layout">
        <aside className="left-sidebar">
          <div className="panel-card">
            <div className="panel-header-row">
              <h3>Games</h3>
              <button
                type="button"
                className="link-btn"
                onClick={() => setSelectedGameFilter('ALL')}
              >
                All ({posts.length})
              </button>
            </div>
            <input
              type="text"
              className="sidebar-search"
              placeholder="Filter games..."
              value={gameSearchQuery}
              onChange={(e) => setGameSearchQuery(e.target.value)}
            />
            <div className="game-list">
              {filteredGames.map((game) => {
                const isSelected = selectedGameFilter === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    className={`game-item ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedGameFilter(isSelected ? 'ALL' : game.id)}
                  >
                    <span className="game-code">{game.code}</span>
                    <span className="game-meta">
                      <strong>{game.name}</strong>
                      <small>{game.genre}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <main className="center-column">
          {activeNav === 'feed' && (
            <>
              <section className="panel-card composer-card">
                <div className="panel-header-row">
                  <h3>Upload Video or Stream Live on Slitch</h3>
                  <div className="mode-toggle-group">
                    <button
                      type="button"
                      className={`chip-btn ${sourceMode === 'upload' ? 'active' : ''}`}
                      onClick={() => {
                        stopBrowserStream();
                        setSourceMode('upload');
                        setEntryType('VIDEO');
                        setEntryNotice('');
                      }}
                    >
                      Upload from PC
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${sourceMode === 'stream' ? 'active' : ''}`}
                      onClick={() => {
                        setSourceMode('stream');
                        setEntryType('LIVE');
                        setEntryNotice('');
                      }}
                    >
                      Stream on Site
                    </button>
                  </div>
                </div>

                {!currentUser ? (
                  <div className="guest-banner">
                    <p>Register or log in to upload videos from your PC or stream live on site.</p>
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => openAuth('register', 'creator')}
                    >
                      Register to Publish
                    </button>
                  </div>
                ) : (
                  <form className="composer-form" onSubmit={handleCreateEntry}>
                    <div className="form-row-2">
                      <select
                        value={entryType}
                        onChange={(e) => setEntryType(e.target.value)}
                      >
                        <option value="VIDEO">VIDEO Clip</option>
                        <option value="LIVE">LIVE Stream</option>
                      </select>

                      <select
                        value={entryGameChoice}
                        onChange={(e) => setEntryGameChoice(e.target.value)}
                      >
                        {MAJOR_GAMES.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {entryGameChoice === 'Other Games' && (
                      <input
                        type="text"
                        placeholder="Enter custom game name..."
                        value={entryCustomGame}
                        onChange={(e) => setEntryCustomGame(e.target.value)}
                      />
                    )}

                    <input
                      type="text"
                      placeholder="Title (e.g. Clutch Ace or Live Ranked Stream)..."
                      value={entryTitle}
                      onChange={(e) => setEntryTitle(e.target.value)}
                    />

                    {sourceMode === 'upload' ? (
                      <div className="upload-box">
                        <label className="file-label">
                          Select video file from computer (.mp4, .webm, .mov)
                          <input
                            type="file"
                            accept="video/*"
                            onChange={handleDesktopFileChange}
                          />
                        </label>
                        {selectedVideoFile && (
                          <small className="file-name">
                            Selected: {selectedVideoFile.name}
                          </small>
                        )}
                      </div>
                    ) : (
                      <div className="live-stream-box">
                        <div className="stream-controls">
                          {!streamActive ? (
                            <>
                              <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => startLiveStreamMode('camera')}
                              >
                                Start Camera Stream
                              </button>
                              <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => startLiveStreamMode('screen')}
                              >
                                Share Screen Stream
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="danger-btn"
                              onClick={stopBrowserStream}
                            >
                              Stop Stream &amp; Save Clip
                            </button>
                          )}
                        </div>
                        <video
                          ref={livePreviewRef}
                          autoPlay
                          playsInline
                          muted
                          className="stream-preview-video"
                        />
                      </div>
                    )}

                    {uploadedMediaUrl && (
                      <div className="uploaded-preview">
                        <small>Media ready for publishing:</small>
                        <video
                          src={uploadedMediaUrl}
                          controls
                          className="feed-video-player"
                        />
                      </div>
                    )}

                    <input
                      type="email"
                      placeholder="Your PayPal email for prize payouts (optional)..."
                      value={entryPaypal}
                      onChange={(e) => setEntryPaypal(e.target.value)}
                    />

                    <div className="composer-footer">
                      <button
                        type="submit"
                        className="primary-btn"
                        disabled={isUploadingMedia}
                      >
                        {isUploadingMedia ? 'Uploading Media...' : 'Publish to Feed'}
                      </button>
                      {entryNotice && <span className="status-text">{entryNotice}</span>}
                    </div>
                  </form>
                )}
              </section>

              <div className="feed-toolbar">
                <div className="tab-group">
                  <button
                    type="button"
                    className={`chip-btn ${activeFeedTab === 'for_you' ? 'active' : ''}`}
                    onClick={() => setActiveFeedTab('for_you')}
                  >
                    For You
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${activeFeedTab === 'live' ? 'active' : ''}`}
                    onClick={() => setActiveFeedTab('live')}
                  >
                    LIVE
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${activeFeedTab === 'winners' ? 'active' : ''}`}
                    onClick={() => setActiveFeedTab('winners')}
                  >
                    Winners
                  </button>
                </div>

                {topInterestTags.length > 0 && (
                  <div className="affinity-pills">
                    {topInterestTags.map((tag) => (
                      <span key={tag} className="affinity-pill">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {(detectedIntents.length > 0 || selectedGameFilter !== 'ALL') && (
                <div className="active-filter-bar">
                  <span>
                    {selectedGameFilter !== 'ALL' ? `Game: ${selectedGameFilter}` : 'All Games'}
                    {detectedIntents.length > 0
                      ? ` • Intent: ${detectedIntents.join(', ')}`
                      : ''}
                  </span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setSelectedGameFilter('ALL');
                      setAiQuery('');
                    }}
                  >
                    Reset Filters
                  </button>
                </div>
              )}

              {visiblePosts.length === 0 ? (
                <div className="panel-card empty-state">
                  <p>No videos or live streams match the current filter.</p>
                </div>
              ) : (
                visiblePosts.map((post) => {
                  const isVoted = votedIds.includes(post.id);
                  const isLiked = likedIds.includes(post.id);
                  const commentsOpen = openCommentsPostId === post.id;

                  return (
                    <article key={post.id} className="panel-card post-card">
                      <div className="post-header">
                        <div className="author-info">
                          <span className="avatar-circle">{post.initials || 'SL'}</span>
                          <div>
                            <div className="author-line">
                              <strong>{post.author}</strong>
                              <span className={`badge ${post.type === 'LIVE' ? 'live' : 'video'}`}>
                                {post.type}
                              </span>
                              {post.isWinner && <span className="badge winner">WINNER</span>}
                            </div>
                            <small className="post-meta">
                              {post.game}
                              {post.participant_paypal ? ` • PayPal: ${post.participant_paypal}` : ''}
                            </small>
                          </div>
                        </div>
                      </div>

                      <h4 className="post-title">{post.title}</h4>

                      {post.media_url && (
                        <video
                          src={post.media_url}
                          controls
                          playsInline
                          className="feed-video-player"
                        />
                      )}

                      <div className="post-actions">
                        <button
                          type="button"
                          className={`action-btn ${isVoted ? 'voted' : ''}`}
                          onClick={() => handleToggleVote(post)}
                        >
                          ▲ Vote ({post.votes || 0})
                        </button>
                        <button
                          type="button"
                          className={`action-btn ${isLiked ? 'liked' : ''}`}
                          onClick={() => handleToggleReact(post)}
                        >
                          ♥ Like ({post.reactions || 0})
                        </button>
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() =>
                            setOpenCommentsPostId(commentsOpen ? null : post.id)
                          }
                        >
                          💬 Comments ({(post.comments || []).length})
                        </button>
                      </div>

                      {commentsOpen && (
                        <div className="comments-section">
                          <div className="comments-list">
                            {(post.comments || []).map((c) => (
                              <div key={c.id} className="comment-item">
                                <strong>{c.author}:</strong> <span>{c.text}</span>
                              </div>
                            ))}
                          </div>
                          <form
                            className="comment-form"
                            onSubmit={(e) => handleAddComment(e, post)}
                          >
                            <input
                              type="text"
                              placeholder="Write a comment..."
                              value={commentDrafts[post.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                            />
                            <button type="submit" className="secondary-btn">
                              Send
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </>
          )}

          {activeNav === 'tournaments' && (
            <section className="panel-card">
              <div className="panel-header-row">
                <h3>Tournaments &amp; Prize Pools</h3>
                <select
                  value={sponsorFilter}
                  onChange={(e) => setSponsorFilter(e.target.value)}
                >
                  <option value="ALL">All Sponsors</option>
                  {uniqueSponsors.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>

              {tourNotice && <p className="status-text">{tourNotice}</p>}

              {visibleTournaments.length === 0 ? (
                <p className="empty-state">No tournaments found for this filter.</p>
              ) : (
                <div className="tournament-list">
                  {visibleTournaments.map((t) => (
                    <div key={t.id} className="tournament-card">
                      <div className="tour-top">
                        <div>
                          <span className="badge video">{t.game}</span>
                          <span className={`badge ${t.funded ? 'live' : 'video'}`}>
                            {t.funded ? 'FUNDED / LIVE' : 'PENDING PAYMENT'}
                          </span>
                          <h4>{t.title}</h4>
                          <small>
                            Sponsor: {t.sponsor} • Status: {t.payout_status} • {t.deadline}
                          </small>
                        </div>
                        <div className="tour-prize">
                          <strong>{formatCurrency(t.prizePool)}</strong>
                          <small>Net payout: {formatCurrency(t.netPrizePool)}</small>
                        </div>
                      </div>

                      <div className="tour-actions">
                        {!t.funded && t.paypal_order_id && (
                          <button
                            type="button"
                            className="primary-btn"
                            onClick={() => handleCaptureTournamentOrder(t)}
                          >
                            Confirm PayPal Payment
                          </button>
                        )}
                        {t.funded && t.payout_status !== 'PAID_OUT' && (
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => handlePayoutWinner(t)}
                          >
                            Pay Out Top Voter Winner
                          </button>
                        )}
                        {t.payout_status === 'PAID_OUT' && (
                          <span className="status-text">
                            Paid to {t.winner_participant} ({t.winner_paypal_email})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeNav === 'paypal' && (
            <section className="panel-card">
              <h3>PayPal Account &amp; Tournament Funding</h3>

              <form className="stack-form" onSubmit={handleBindPaypal}>
                <label>Link Your PayPal Email (for receiving prize payouts)</label>
                <div className="inline-row">
                  <input
                    type="email"
                    placeholder="your-paypal@example.com"
                    value={paypalInput}
                    onChange={(e) => setPaypalInput(e.target.value)}
                  />
                  <button type="submit" className="primary-btn">
                    Save PayPal
                  </button>
                </div>
                {boundPaypal && (
                  <small className="status-text">Linked PayPal: {boundPaypal}</small>
                )}
                {paypalNotice && <small className="status-text">{paypalNotice}</small>}
              </form>

              <hr className="divider" />

              <h4>Create &amp; Fund a New Tournament via PayPal</h4>
              <form className="stack-form" onSubmit={handleCreateTournamentOrder}>
                <div className="form-row-2">
                  <select
                    value={newTourGameChoice}
                    onChange={(e) => setNewTourGameChoice(e.target.value)}
                  >
                    {MAJOR_GAMES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Prize Pool (USD)"
                    value={newTourPrize}
                    onChange={(e) => setNewTourPrize(e.target.value)}
                  />
                </div>

                {newTourGameChoice === 'Other Games' && (
                  <input
                    type="text"
                    placeholder="Custom game name..."
                    value={customTourGame}
                    onChange={(e) => setCustomTourGame(e.target.value)}
                  />
                )}

                <input
                  type="text"
                  placeholder="Tournament Title..."
                  value={newTourTitle}
                  onChange={(e) => setNewTourTitle(e.target.value)}
                />

                <input
                  type="text"
                  placeholder="Deadline (e.g. Ends in 5 days)"
                  value={newTourDeadline}
                  onChange={(e) => setNewTourDeadline(e.target.value)}
                />

                <button type="submit" className="primary-btn">
                  Create PayPal Order
                </button>
              </form>

              {pendingOrder?.approveUrl && (
                <div className="order-box">
                  <p>
                    Order ID: <strong>{pendingOrder.orderId}</strong>
                  </p>
                  <a
                    href={pendingOrder.approveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="secondary-btn"
                  >
                    Open PayPal Checkout
                  </a>
                  {pendingOrder.tournament && (
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => handleCaptureTournamentOrder(pendingOrder.tournament)}
                    >
                      Confirm Payment Now
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {activeNav === 'friends' && currentUser && (
            <section className="panel-card">
              <h3>Friends &amp; Requests</h3>

              <form className="inline-row" onSubmit={handleSendFriendRequest}>
                <input
                  type="text"
                  placeholder="Username to add as friend..."
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                />
                <button type="submit" className="primary-btn">
                  Add Friend
                </button>
              </form>

              {sentRequestIds.length > 0 && (
                <p className="status-text">
                  Requests sent to: {sentRequestIds.join(', ')}
                </p>
              )}

              {friendRequests.length > 0 && (
                <div className="requests-box">
                  <h4>Pending Requests</h4>
                  {friendRequests.map((reqItem) => (
                    <div key={reqItem.id} className="request-row">
                      <span>{reqItem.name}</span>
                      <div className="inline-row">
                        <button
                          type="button"
                          className="primary-btn"
                          onClick={() => handleRespondFriendRequest(reqItem.id, 'accept')}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => handleRespondFriendRequest(reqItem.id, 'decline')}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="text"
                className="sidebar-search"
                placeholder="Search friends..."
                value={friendsTabSearch}
                onChange={(e) => setFriendsTabSearch(e.target.value)}
              />

              <div className="friends-grid">
                {filteredFriends.map((f) => (
                  <div key={f.id || f.name} className="friend-card">
                    <strong>{f.name}</strong>
                    <small>{f.online ? 'Online' : 'Offline'}</small>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        setSelectedFriend(f.name);
                        setMessengerOpen(true);
                      }}
                    >
                      Message
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        <aside className="right-sidebar">
          <div className="panel-card">
            <h3>Platform Role</h3>
            <div className="mode-toggle-group">
              <button
                type="button"
                className={`chip-btn ${role === 'creator' ? 'active' : ''}`}
                onClick={() => setRole('creator')}
              >
                Creator
              </button>
              <button
                type="button"
                className={`chip-btn ${role === 'sponsor' ? 'active' : ''}`}
                onClick={() => setRole('sponsor')}
              >
                Sponsor
              </button>
            </div>
            <p className="muted-note">
              {role === 'creator'
                ? 'Upload videos from your PC or stream live to win tournament prize pools.'
                : 'Fund tournaments via PayPal and reward top-voted creators.'}
            </p>
          </div>

          <div className="panel-card">
            <h3>Active Tournaments</h3>
            {activeTournaments.slice(0, 4).map((t) => (
              <div key={t.id} className="mini-tour-item">
                <div>
                  <strong>{t.title}</strong>
                  <small>{t.game}</small>
                </div>
                <span className="prize-tag">{formatCurrency(t.prizePool)}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {messengerOpen && currentUser && (
        <div className="messenger-drawer">
          <div className="messenger-header">
            <strong>Chat • {selectedFriend}</strong>
            <button
              type="button"
              className="link-btn"
              onClick={() => setMessengerOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="messenger-messages">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`msg-bubble ${m.sender === 'me' ? 'mine' : 'theirs'}`}
              >
                {m.text}
              </div>
            ))}
          </div>
          <form className="comment-form" onSubmit={handleSendChatMessage}>
            <input
              type="text"
              placeholder="Type message..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" className="primary-btn">
              Send
            </button>
          </form>
        </div>
      )}

      {authModalOpen && (
        <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header-row">
              <h3>{authMode === 'register' ? 'Create Slitch Account' : 'Log In to Slitch'}</h3>
              <button
                type="button"
                className="link-btn"
                onClick={() =>
                  setAuthMode(authMode === 'register' ? 'login' : 'register')
                }
              >
                {authMode === 'register' ? 'Have an account? Log In' : 'Need an account? Register'}
              </button>
            </div>

            <form className="stack-form" onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <input
                  type="text"
                  placeholder="Username (e.g. Giga)"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                />
              )}

              <input
                type="email"
                placeholder="Email address"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
              />

              {authMode === 'register' && (
                <>
                  <input
                    type="email"
                    placeholder="PayPal email (optional)"
                    value={authPaypalEmail}
                    onChange={(e) => setAuthPaypalEmail(e.target.value)}
                  />
                  <select
                    value={authInitialRole}
                    onChange={(e) => setAuthInitialRole(e.target.value)}
                  >
                    <option value="creator">Creator (Stream &amp; Upload Videos)</option>
                    <option value="sponsor">Sponsor (Fund Tournaments)</option>
                  </select>
                </>
              )}

              {authError && <p className="error-text">{authError}</p>}

              <button type="submit" className="primary-btn">
                {authMode === 'register' ? 'Register' : 'Log In'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
