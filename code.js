(function(Scratch) {
    'use strict';

    if (!Scratch.extensions.unsandboxed) {
        throw new Error('This extension must run in Unsandboxed mode');
    }

    const formatMessage = Scratch.translate;

    const layoutMap = {
        'й': 'q', 'ц': 'w', 'у': 'e', 'к': 'r', 'е': 't', 'н': 'y', 'г': 'u', 'ш': 'i', 'щ': 'o', 'з': 'p',
        'ф': 'a', 'ы': 's', 'в': 'd', 'а': 'f', 'п': 'g', 'р': 'h', 'о': 'j', 'л': 'k', 'д': 'l',
        'я': 'z', 'ч': 'x', 'с': 'c', 'м': 'v', 'и': 'b', 'т': 'n', 'ь': 'm',
        'х': '[', 'ъ': ']', 'ж': ';', 'э': '\'', 'б': ',', 'ю': '.', 'ё': '`'
    };

    Scratch.translate.setup({
        en: { 
            'action.create': 'assign action [NAME] to [BIND]', 
            'action.isActive': 'is action [NAME] active?',
            'gp.vibrate': 'vibrate active gamepad (strong: [S], weak: [W]) for [T] ms',
            'gp.axis': 'axis [AXIS] of active gamepad',
            'settings.get': 'export settings (JSON)',
            'settings.load': 'import settings [JSON]'
        },
        ru: { 
            'action.create': 'назначить действие [NAME] на [BIND]', 
            'action.isActive': 'действие [NAME] активно?',
            'gp.vibrate': 'вибрация активного геймпада (сила: [S], слабая: [W]) на [T] мс',
            'gp.axis': 'ось [AXIS] активного геймпада',
            'settings.get': 'экспорт настроек (JSON)',
            'settings.load': 'импорт настроек [JSON]'
        }
    });

    class KeybindManager {
        constructor() {
            this.actions = {};
            this.heldKeys = new Set();
            this.activeGamepadIndex = 0;
            this.isDetecting = false;
            this.lastDetectedCombo = "";

            window.addEventListener('keydown', (event) => {
                this.onKeyDown(event);
            });

            window.addEventListener('keyup', (event) => {
                this.onKeyUp(event);
            });

            window.addEventListener('blur', () => {
                this.heldKeys.clear();
            });

            this.pollGamepads();
        }

        normalizeKey(keyName) {
            let key = keyName.toLowerCase();
            if (key === ' ') {
                return 'space';
            }
            if (layoutMap[key]) {
                return layoutMap[key];
            }
            return key;
        }

        onKeyDown(event) {
            if (event.repeat === true && this.isDetecting === false) {
                return;
            }
            const normalized = this.normalizeKey(event.key);
            this.heldKeys.add(normalized);
            if (this.isDetecting === true) {
                this.updateDetectionString(true);
            }
        }

        onKeyUp(event) {
            const normalized = this.normalizeKey(event.key);
            this.heldKeys.delete(normalized);
        }

        pollGamepads() {
            const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
            let inputChanged = false;
            const currentFrameGamepadButtons = new Set();

            for (let i = 0; i < gamepads.length; i++) {
                const gp = gamepads[i];
                if (gp !== null) {
                    for (let b = 0; b < gp.buttons.length; b++) {
                        if (gp.buttons[b].pressed === true) {
                            const keyString = "gamepad" + (i + 1) + ".button" + b;
                            currentFrameGamepadButtons.add(keyString);
                            if (this.heldKeys.has(keyString) === false) {
                                this.heldKeys.add(keyString);
                                inputChanged = true;
                            }
                        }
                    }
                }
            }

            for (let heldKey of this.heldKeys) {
                if (heldKey.startsWith('gamepad')) {
                    if (currentFrameGamepadButtons.has(heldKey) === false) {
                        this.heldKeys.delete(heldKey);
                    }
                }
            }

            if (inputChanged === true && this.isDetecting === true) {
                this.updateDetectionString(true);
            }

            requestAnimationFrame(() => {
                this.pollGamepads();
            });
        }

        updateDetectionString(isKeyPress) {
            if (this.isDetecting === true && isKeyPress === true) {
                if (this.heldKeys.size > 0) {
                    const sortedArray = Array.from(this.heldKeys).sort();
                    this.lastDetectedCombo = sortedArray.join('+');
                }
            }
        }

        getInfo() {
            return {
                id: 'advancedKeybinds',
                name: 'Keybind Manager Pro',
                color1: '#2C3E50',
                blocks: [
                    {
                        opcode: 'createOrUpdateAction',
                        blockType: Scratch.BlockType.COMMAND,
                        text: formatMessage({ id: 'action.create' }),
                        arguments: {
                            NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Jump' },
                            BIND: { type: Scratch.ArgumentType.STRING, defaultValue: 'space' }
                        }
                    },
                    {
                        opcode: 'isActionActive',
                        blockType: Scratch.BlockType.BOOLEAN,
                        text: formatMessage({ id: 'action.isActive' }),
                        arguments: { NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Jump' } }
                    },
                    '---',
                    {
                        opcode: 'setActiveGamepad',
                        blockType: Scratch.BlockType.COMMAND,
                        text: 'выбрать активный геймпад № [NUM]',
                        arguments: { NUM: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 } }
                    },
                    {
                        opcode: 'getGamepadAxis',
                        blockType: Scratch.BlockType.REPORTER,
                        text: formatMessage({ id: 'gp.axis' }),
                        arguments: { AXIS: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 } }
                    },
                    {
                        opcode: 'vibrateGamepad',
                        blockType: Scratch.BlockType.COMMAND,
                        text: formatMessage({ id: 'gp.vibrate' }),
                        arguments: {
                            S: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1.0 },
                            W: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1.0 },
                            T: { type: Scratch.ArgumentType.NUMBER, defaultValue: 200 }
                        }
                    },
                    '---',
                    { opcode: 'startDetecting', blockType: Scratch.BlockType.COMMAND, text: 'начать запись ввода' },
                    { opcode: 'getDetectedCombo', blockType: Scratch.BlockType.REPORTER, text: 'результат записи' },
                    { opcode: 'stopDetecting', blockType: Scratch.BlockType.COMMAND, text: 'стоп' },
                    '---',
                    { opcode: 'getSettings', blockType: Scratch.BlockType.REPORTER, text: formatMessage({ id: 'settings.get' }) },
                    { 
                        opcode: 'loadSettings', 
                        blockType: Scratch.BlockType.COMMAND, 
                        text: formatMessage({ id: 'settings.load' }), 
                        arguments: { JSON: { type: Scratch.ArgumentType.STRING, defaultValue: '{}' } } 
                    }
                ]
            };
        }

        vibrateGamepad(args) {
            const gamepads = navigator.getGamepads();
            const gp = gamepads[this.activeGamepadIndex];
            // Проверяем наличие геймпада и поддержку вибро-актуатора
            if (gp !== null && gp !== undefined) {
                if (gp.vibrationActuator !== undefined && gp.vibrationActuator.playEffect !== undefined) {
                    gp.vibrationActuator.playEffect("dual-rumble", {
                        startDelay: 0,
                        duration: args.T,
                        strongMagnitude: args.S,
                        weakMagnitude: args.W
                    });
                }
            }
        }

        createOrUpdateAction(args) {
            const keysArray = args.BIND.toString().split('+').map(function(item) {
                return item.trim().toLowerCase();
            });
            this.actions[args.NAME] = keysArray;
        }

        isActionActive(args) {
            const requiredKeys = this.actions[args.NAME];
            if (requiredKeys === undefined) return false;
            for (let i = 0; i < requiredKeys.length; i++) {
                if (this.heldKeys.has(requiredKeys[i]) === false) return false;
            }
            return true;
        }

        setActiveGamepad(args) {
            this.activeGamepadIndex = Math.max(0, args.NUM - 1);
        }

        getGamepadAxis(args) {
            const gp = navigator.getGamepads()[this.activeGamepadIndex];
            if (gp !== null && gp !== undefined) {
                return gp.axes[args.AXIS] || 0;
            }
            return 0;
        }

        startDetecting() { this.isDetecting = true; this.lastDetectedCombo = ""; }
        stopDetecting() { this.isDetecting = false; }
        getDetectedCombo() { return this.lastDetectedCombo; }
        getSettings() { return JSON.stringify(this.actions); }
        loadSettings(args) { try { this.actions = JSON.parse(args.JSON); } catch(e) {} }
    }

    Scratch.extensions.register(new KeybindManager());
})(Scratch);
