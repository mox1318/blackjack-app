/**
 * Blackjack Game Logic
 */

// --- Constants & Config ---
const SUITS = ['♠', '♥', '♦', '♣'];
const VALUES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const DEFAULT_BALANCE = 1000;

// --- Classes ---

class Card {
    constructor(suit, value) {
        this.suit = suit;
        this.value = value;
    }

    get color() {
        return (this.suit === '♥' || this.suit === '♦') ? 'red' : 'black';
    }

    get score() {
        if (this.value === 'A') return 11;
        if (['K', 'Q', 'J'].includes(this.value)) return 10;
        return parseInt(this.value);
    }
}

class Deck {
    constructor(numberOfDecks = 1) {
        this.numberOfDecks = numberOfDecks;
        this.cards = [];
        this.reset();
    }

    reset() {
        this.cards = [];
        for (let i = 0; i < this.numberOfDecks; i++) {
            for (let suit of SUITS) {
                for (let value of VALUES) {
                    this.cards.push(new Card(suit, value));
                }
            }
        }
        this.shuffle();
    }

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    deal() {
        return this.cards.pop();
    }
}

class Hand {
    constructor(elementId, scoreElementId) {
        this.cards = [];
        this.element = document.getElementById(elementId);
        this.scoreElement = document.getElementById(scoreElementId);
    }

    addCard(card) {
        this.cards.push(card);
        this.renderCard(card);
        this.updateScore();
    }

    getScore() {
        let score = 0;
        let aces = 0;

        for (let card of this.cards) {
            score += card.score;
            if (card.value === 'A') aces++;
        }

        while (score > 21 && aces > 0) {
            score -= 10;
            aces--;
        }

        return score;
    }

    updateScore() {
        this.scoreElement.textContent = this.getScore();
    }

    renderCard(card) {
        const cardDiv = document.createElement('div');
        cardDiv.className = `card ${card.color} animate-deal`;

        cardDiv.innerHTML = `
            <div class="card-value-top">${card.value}</div>
            <div class="card-suit-center">${card.suit}</div>
            <div class="card-value-bottom">${card.value}</div>
        `;

        this.element.appendChild(cardDiv);
    }

    clear() {
        this.cards = [];
        this.element.innerHTML = '';
        this.scoreElement.textContent = '';
    }
}

class ProfileManager {
    constructor() {
        this.profiles = JSON.parse(localStorage.getItem('blackjack_profiles')) || {};
    }

    getProfile(name) {
        if (!this.profiles[name]) {
            this.profiles[name] = {
                name: name,
                balance: DEFAULT_BALANCE,
                wins: 0,
                losses: 0,
                pushes: 0
            };
            this.save();
        }
        return this.profiles[name];
    }

    updateProfile(profile) {
        this.profiles[profile.name] = profile;
        this.save();
    }

    save() {
        localStorage.setItem('blackjack_profiles', JSON.stringify(this.profiles));
    }

    getAllProfiles() {
        return Object.values(this.profiles);
    }
}

class Game {
    constructor() {
        this.profileManager = new ProfileManager();
        this.currentProfile = null;
        this.deck = null;
        this.numberOfDecks = 6;

        this.playerHand = new Hand('player-cards', 'player-score');
        this.dealerHand = new Hand('dealer-cards', 'dealer-score');

        this.currentBet = 0;
        this.isPlaying = false;

        // UI Elements
        this.ui = {
            startScreen: document.getElementById('start-screen'),
            inputName: document.getElementById('profile-name'),
            selectDecks: document.getElementById('deck-count'),
            btnStart: document.getElementById('btn-start-game'),
            profileDisplay: document.getElementById('profile-display'),
            balanceDisplay: document.getElementById('balance-display'),
            betControls: document.getElementById('betting-controls'),
            gameControls: document.getElementById('game-controls'),
            inputBet: document.getElementById('bet-amount'),
            btnPlaceBet: document.getElementById('btn-place-bet'),
            btnHit: document.getElementById('btn-hit'),
            btnStand: document.getElementById('btn-stand'),
            btnDeal: document.getElementById('btn-deal'), // Now "Next Hand"
            msgArea: document.getElementById('game-message')
        };

        this.initEventHandlers();
        this.loadRecentProfiles();
    }

    initEventHandlers() {
        this.ui.btnStart.addEventListener('click', () => this.handleStartGame());
        this.ui.btnPlaceBet.addEventListener('click', () => this.handlePlaceBet());
        this.ui.btnHit.addEventListener('click', () => this.hit());
        this.ui.btnStand.addEventListener('click', () => this.stand());
        this.ui.btnDeal.addEventListener('click', () => this.prepareNewHand());
    }

    loadRecentProfiles() {
        // Optional: populate a list of recent profiles for easy selection
        const profiles = this.profileManager.getAllProfiles();
        const list = document.getElementById('profile-list');
        // Simple list logic implementation left for future polish
    }

    handleStartGame() {
        const name = this.ui.inputName.value.trim() || "Player";
        this.numberOfDecks = parseInt(this.ui.selectDecks.value);

        this.currentProfile = this.profileManager.getProfile(name);
        this.updateProfileUI();

        // Hide start screen
        this.ui.startScreen.classList.add('hidden');

        // Init logic
        this.deck = new Deck(this.numberOfDecks);
        this.prepareNewHand();
    }

    updateProfileUI() {
        if (!this.currentProfile) return;
        this.ui.profileDisplay.textContent = this.currentProfile.name;
        this.ui.balanceDisplay.textContent = `$${this.currentProfile.balance}`;
    }

    prepareNewHand() {
        this.playerHand.clear();
        this.dealerHand.clear();
        this.isPlaying = false;

        // Reset controls to betting phase
        this.toggleControls('betting');
        this.setMessage("Place your bet");
        this.ui.btnDeal.classList.add('hidden');

        // Check if bust (balance 0) - Give pity money?
        if (this.currentProfile.balance <= 0) {
            this.currentProfile.balance = 500; // Refill
            this.profileManager.updateProfile(this.currentProfile);
            this.updateProfileUI();
            this.setMessage("Balance refilled! Place your bet.");
        }
    }

    handlePlaceBet() {
        const bet = parseInt(this.ui.inputBet.value);
        if (isNaN(bet) || bet <= 0) {
            this.setMessage("Invalid bet amount!");
            return;
        }
        if (bet > this.currentProfile.balance) {
            this.setMessage("Insufficient funds!");
            return;
        }

        this.currentBet = bet;
        this.currentProfile.balance -= bet;
        this.profileManager.updateProfile(this.currentProfile);
        this.updateProfileUI();

        this.startHand();
    }

    startHand() {
        this.isPlaying = true;
        this.toggleControls('playing');
        this.setMessage("Good Luck!");

        // Check if deck needs reshuffle (simple heuristic: < 20% cards left)
        if (this.deck.cards.length < (this.numberOfDecks * 52 * 0.2)) {
            this.deck.reset();
            this.setMessage("Shuffling deck...");
        }

        // Deal logic
        this.playerHand.addCard(this.deck.deal());
        this.dealerHand.addCard(this.deck.deal());
        this.playerHand.addCard(this.deck.deal());

        if (this.playerHand.getScore() === 21) {
            this.endGame('blackjack');
        }
    }

    hit() {
        if (!this.isPlaying) return;

        this.playerHand.addCard(this.deck.deal());
        const score = this.playerHand.getScore();

        if (score > 21) {
            this.endGame('bust');
        } else if (score === 21) {
            // Optional auto-stand
        }
    }

    async stand() {
        if (!this.isPlaying) return;
        this.toggleControls('dealer');
        this.setMessage("Dealer's turn...");

        while (this.dealerHand.getScore() < 17) {
            await this.wait(600);
            this.dealerHand.addCard(this.deck.deal());
        }

        this.determineWinner();
    }

    determineWinner() {
        const pScore = this.playerHand.getScore();
        const dScore = this.dealerHand.getScore();

        if (dScore > 21) {
            this.endGame('win', 'Dealer Busts! You Win!');
        } else if (pScore > dScore) {
            this.endGame('win', 'You Win!');
        } else if (pScore < dScore) {
            this.endGame('loss', 'Dealer Wins!');
        } else {
            this.endGame('push', 'Push! It\'s a tie.');
        }
    }

    endGame(result, messageCustom) {
        this.isPlaying = false;
        this.toggleControls('result');

        let payout = 0;
        let message = messageCustom;

        if (result === 'blackjack') {
            payout = Math.ceil(this.currentBet * 2.5); // 3:2 payout (1.5 + original bet = 2.5 total returned)
            message = "Blackjack! You win 3:2 payout!";
            this.currentProfile.wins++;
        } else if (result === 'win') {
            payout = this.currentBet * 2;
            this.currentProfile.wins++;
        } else if (result === 'push') {
            payout = this.currentBet;
            this.currentProfile.pushes++;
        } else { // Loss or Bust
            payout = 0;
            if (!message) message = "You lost.";
            this.currentProfile.losses++;
        }

        if (payout > 0) {
            this.currentProfile.balance += payout;
        }

        this.profileManager.updateProfile(this.currentProfile);
        this.updateProfileUI();
        this.setMessage(message);

        // Show "Next Hand" button
        this.ui.btnDeal.classList.remove('hidden');
    }

    toggleControls(mode) {
        // Hides logic for different states
        const { betControls, gameControls, btnHit, btnStand, btnDeal } = this.ui;

        // Reset classes
        betControls.classList.add('hidden');
        gameControls.classList.add('hidden');
        btnHit.disabled = false;
        btnStand.disabled = false;
        btnDeal.classList.add('hidden');

        if (mode === 'betting') {
            betControls.classList.remove('hidden');
        } else if (mode === 'playing') {
            gameControls.classList.remove('hidden');
        } else if (mode === 'dealer') {
            gameControls.classList.remove('hidden');
            btnHit.disabled = true;
            btnStand.disabled = true;
        } else if (mode === 'result') {
            gameControls.classList.remove('hidden');
            btnHit.disabled = true;
            btnStand.disabled = true;
            btnDeal.classList.remove('hidden');
        }
    }

    setMessage(msg) {
        this.ui.msgArea.innerHTML = `<p id="game-message">${msg}</p>`;
    }

    wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
