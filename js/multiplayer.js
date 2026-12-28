// Zero-backend Peer-to-Peer Multiplayer via PeerJS (public signaling)
// Host claims peer ID = `velvet-roast-${roomCode}-host`
// Friends connect to that host and exchange state + webcam/mic media streams!

export class MultiplayerManager {
  constructor({ roomCode, profile, onPeerState, onPeerStream, onPeerLeave, onChat, onStatus, onEmote, onDrinkGift, onScreenSync }) {
    this.roomCode = roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    this.hostId = `velvet-roast-${this.roomCode}-host`;
    this.profile = profile;
    this.onPeerState = onPeerState;
    this.onPeerStream = onPeerStream;
    this.onPeerLeave = onPeerLeave;
    this.onChat = onChat;
    this.onStatus = onStatus;
    this.onEmote = onEmote;
    this.onDrinkGift = onDrinkGift;
    this.onScreenSync = onScreenSync;

    this.peer = null;
    this.isHost = false;
    this.connections = new Map(); // peerId -> DataConnection
    this.mediaCalls = new Map();  // peerId -> MediaConnection
    this.localStream = null;
    this.myPeerId = null;
  }

  start(localStream) {
    this.localStream = localStream;
    if (typeof window.Peer === 'undefined') {
      this.onStatus('Offline (Solo mode)');
      return;
    }

    // Try becoming the room host first
    const peer = new window.Peer(this.hostId, { debug: 0 });
    this.peer = peer;

    peer.on('open', (id) => {
      this.myPeerId = id;
      this.isHost = true;
      this.onStatus(`Room: ${this.roomCode} • Host`);
      this._bindIncoming();
    });

    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        // Room already has a host — join as guest!
        this._joinAsGuest();
      } else {
        console.warn('PeerJS error:', err.type);
        this.onStatus(`Room: ${this.roomCode} • Solo`);
      }
    });
  }

  _joinAsGuest() {
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
    }
    const guestPeer = new window.Peer({ debug: 0 });
    this.peer = guestPeer;
    this.isHost = false;

    guestPeer.on('open', (id) => {
      this.myPeerId = id;
      this.onStatus(`Room: ${this.roomCode} • Connected`);
      this._bindIncoming();

      const conn = guestPeer.connect(this.hostId, { reliable: true });
      this._setupDataConn(conn);

      if (this.localStream) {
        const call = guestPeer.call(this.hostId, this.localStream);
        this._setupMediaCall(call);
      }
    });

    guestPeer.on('error', () => {
      this.onStatus(`Room: ${this.roomCode} • Solo`);
    });
  }

  _bindIncoming() {
    this.peer.on('connection', (conn) => {
      this._setupDataConn(conn);
      // Host introduces new peer to everyone else by sending peer list later via state broadcast
    });

    this.peer.on('call', (call) => {
      call.answer(this.localStream || undefined);
      this._setupMediaCall(call);
    });
  }

  _setupDataConn(conn) {
    const pid = conn.peer;
    this.connections.set(pid, conn);

    conn.on('open', () => {
      this.onChat({ system: true, text: `A friend stepped inside the cafe.` });
      if (this.localStream && !this.mediaCalls.has(pid)) {
        try {
          const call = this.peer.call(pid, this.localStream);
          this._setupMediaCall(call);
        } catch {}
      }
      this._emitCount();
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      const relay = () => {
        if (this.isHost) {
          this.connections.forEach((otherConn, otherId) => {
            if (otherId !== pid && otherConn.open) otherConn.send(msg);
          });
        }
      };
      if (msg.type === 'state') {
        this.onPeerState(msg.id || pid, msg.payload);
        relay();
      } else if (msg.type === 'chat') {
        this.onChat(msg.payload);
        relay();
      } else if (msg.type === 'emote') {
        this.onEmote?.(msg.payload);
        relay();
      } else if (msg.type === 'drink_gift') {
        this.onDrinkGift?.(msg.payload);
        relay();
      } else if (msg.type === 'screen_sync') {
        this.onScreenSync?.(msg.payload);
        relay();
      }
    });

    conn.on('close', () => {
      this.connections.delete(pid);
      this.onPeerLeave(pid);
      this._emitCount();
    });
  }

  _setupMediaCall(call) {
    const pid = call.peer;
    this.mediaCalls.set(pid, call);
    call.on('stream', (remoteStream) => {
      this.onPeerStream(pid, remoteStream);
    });
    call.on('close', () => {
      this.mediaCalls.delete(pid);
    });
  }

  _emitCount() {
    const total = this.connections.size + 1;
    this.onStatus(`Room: ${this.roomCode} • ${total} online`);
  }

  broadcastState(payload) {
    if (!this.myPeerId) return;
    const msg = { type: 'state', id: this.myPeerId, payload };
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }

  broadcastChat(sender, text) {
    const msg = { type: 'chat', payload: { sender, text } };
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }

  broadcastEmote(payload) {
    const msg = { type: 'emote', payload };
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }

  broadcastDrinkGift(payload) {
    const msg = { type: 'drink_gift', payload };
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }

  broadcastScreenSync(payload) {
    const msg = { type: 'screen_sync', payload };
    this.connections.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }
}
