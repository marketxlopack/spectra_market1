import React, { useEffect, useRef, useState } from "react";

/**
 * TelegramAuthSplash – стабильная версия для песочницы и продакшна.
 *
 * Фикс ошибки "Script error.":
 *  - В песочнице внешние скрипты (telegram.org) могут не грузиться → падал вызов виджета/колбэка.
 *  - Добавлен безопасный флаг FLAGS.USE_WIDGET. По умолчанию OFF: виджет не инжектится, есть эмуляция авторизации.
 *  - Если включить виджет, он грузится в try/catch, onerror → graceful fallback.
 *  - window.onTelegramAuth объявляется и очищается корректно.
 *
 * Машина состояний:
 *   auth → loading → menu
 *
 * Тест‑демо:
 *   - export Demo_EmulatedAuth: автологин через 600мс.
 *   - export Demo_AuthNoBot: поведение, если BOT_USERNAME не задан.
 */

const CFG = {
  BOT_USERNAME: "YOUR_BOT_USERNAME", // ← замени на имя бота без @
  AUTH_URL: "/api/auth/telegram",    // ← эндпоинт в твоём бэкенде
  REQUEST_ACCESS: "write",            // write или read
};

const FLAGS = {
  USE_WIDGET: false, // ⚠️ В песочнице оставь false. В проде поставь true, чтобы загрузить виджет.
};

type TgUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date?: string | number;
  hash?: string;
};

export default function TelegramAuthSplash() {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<"auth" | "loading" | "menu">("auth");
  const [user, setUser] = useState<TgUser | null>(null);
  const [widgetError, setWidgetError] = useState<string | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);

  useEffect(() => {
    // Безопасный режим: не инжектим скрипт в песочнице
    if (!FLAGS.USE_WIDGET) return;
    if (!slotRef.current) return;

    // Экспортируем callback для data-onauth (SPA режим)
    (window as any).onTelegramAuth = (u: TgUser) => handleAuthSuccess(u);

    try {
      const existing = document.querySelector(
        `script[src^="https://telegram.org/js/telegram-widget.js"]`
      ) as HTMLScriptElement | null;

      const script = existing || document.createElement("script");
      if (!existing) {
        script.src = "https://telegram.org/js/telegram-widget.js?22";
        script.async = true;
        script.defer = true;
        script.setAttribute("data-telegram-login", CFG.BOT_USERNAME || "");
        script.setAttribute("data-size", "large");
        script.setAttribute("data-userpic", "false");
        script.setAttribute("data-request-access", CFG.REQUEST_ACCESS);
        // Поддерживаем оба режима: SPA (onAuth) и редирект (auth-url)
        script.setAttribute("data-onauth", "onTelegramAuth");
        if (CFG.AUTH_URL) script.setAttribute("data-auth-url", CFG.AUTH_URL);
        script.onerror = () => setWidgetError("Widget blocked or failed to load");
        script.onload = () => setWidgetReady(true);
        slotRef.current.appendChild(script);
      } else {
        const clone = existing.cloneNode(true) as HTMLScriptElement;
        clone.setAttribute("data-onauth", "onTelegramAuth");
        if (CFG.AUTH_URL) clone.setAttribute("data-auth-url", CFG.AUTH_URL);
        clone.onerror = () => setWidgetError("Widget blocked or failed to load");
        clone.onload = () => setWidgetReady(true);
        slotRef.current.innerHTML = "";
        slotRef.current.appendChild(clone);
      }
    } catch (err) {
      setWidgetError("Widget injection error");
    }

    return () => {
      try {
        // убираем callback, если был задан
        if ((window as any).onTelegramAuth) delete (window as any).onTelegramAuth;
      } catch {}
    };
  }, []);

  const handleAuthSuccess = (u: TgUser) => {
    setUser(u);
    setPhase("loading");
    // имитируем обработку профиля
    setTimeout(() => setPhase("menu"), 1200);
  };

  const simulateAuth = () => {
    handleAuthSuccess({
      id: 42,
      first_name: "Spectra",
      last_name: "User",
      username: "spectra_demo",
      photo_url: "",
      auth_date: Date.now(),
      hash: "dev",
    });
  };

  const openOAuth = () => {
    // Если виджет выключен/заблокирован — просто эмулируем
    if (!FLAGS.USE_WIDGET) return simulateAuth();
    try {
      const origin = encodeURIComponent(window.location.origin);
      const url = `https://oauth.telegram.org/auth?bot=${CFG.BOT_USERNAME}&origin=${origin}&embed=1&request_access=${CFG.REQUEST_ACCESS}`;
      window.open(url, "tg_oauth", "noopener,noreferrer,width=550,height=700");
    } catch {
      simulateAuth();
    }
  };

  const openCommunity = () => {
    window.open("https://t.me/+gADPD5Z68f9kNTYy", "_blank");
  };

  // === РЕНДЕР ПО ФАЗАМ ===
  if (phase === "loading") return <LoadingScreen user={user || undefined} />;
  if (phase === "menu") return <MainMenu user={user || undefined} onLogout={() => { setUser(null); setPhase("auth"); }} />;

  // === AUTH ===
  const botUnset = !CFG.BOT_USERNAME || CFG.BOT_USERNAME === "YOUR_BOT_USERNAME";

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1020] via-[#0b0f1a] to-[#0a0d16] text-white flex items-center justify-center p-6">
      <div className="relative w-full max-w-[720px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10 p-8 md:p-12 flex flex-col gap-6">
        {/* фон‑узор */}
        <div
          className="absolute inset-0 opacity-[.18]"
          style={{
            backgroundImage:
              "radial-gradient(120px 120px at 10% 10%, rgba(120,170,255,.25), transparent 60%), radial-gradient(160px 140px at 90% 20%, rgba(120,255,210,.2), transparent 60%), radial-gradient(160px 160px at 50% 120%, rgba(180,120,255,.22), transparent 60%)",
          }}
        />

        <Logo />
        <h1 className="text-3xl md:text-4xl font-bold leading-tight z-10">Заходи через Telegram</h1>
        <p className="text-white/70 max-w-prose z-10">
          Моментальная авторизация без паролей. Мы получим только твои публичные
          данные Telegram (имя, юзернейм, аватар) — и создадим профиль.
        </p>

        {/* Слот для виджета Telegram (если включён) */}
        <div className="mt-2 z-10 min-h-[44px]" id="tg-login-slot" ref={slotRef} />
        {FLAGS.USE_WIDGET && (
          <div className="text-xs mt-1">
            {!widgetReady && !widgetError && <span className="text-white/50">Загружаем виджет…</span>}
            {widgetError && <span className="text-red-300">{widgetError}. Используем локальный вход.</span>}
          </div>
        )}

        {/* Fallback‑кнопки */}
        <div className="flex gap-3 pt-2 z-10">
          <button
            onClick={openOAuth}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 font-bold text-lg hover:bg-white/90 transition"
          >
            <TelegramIcon className="w-6 h-6" /> Continue
          </button>
          <button
            onClick={openCommunity}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 ring-1 ring-white/20 hover:bg-white/15 transition"
          >
            Join our Telegram Community
          </button>
        </div>

        {botUnset && (
          <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 mt-3 z-10">
            Подсказка: укажи CFG.BOT_USERNAME и включи FLAGS.USE_WIDGET=true для настоящей авторизации.
          </div>
        )}

        <div className="text-xs text-white/75 pt-3 z-10">
          Продолжая, вы соглашаетесь с Политикой конфиденциальности и Условиями сервиса.
        </div>
      </div>
    </div>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2 text-white/90 z-10">
      <TelegramIcon className="w-6 h-6" />
      <span className="font-semibold tracking-wide">Spectra Market</span>
    </div>
  );
}

function TelegramIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M9.97 15.2l-.24 3.4c.35 0 .5-.15.68-.33l1.63-1.57 3.38 2.47c.62.34 1.07.16 1.24-.57l2.25-10.55c.2-.9-.33-1.25-.93-1.03L3.8 10.1c-.88.34-.87.83-.15 1.05l3.9 1.2 9.05-5.71c.43-.27.82-.12.5.16l-7.12 6.5z" />
    </svg>
  );
}

// =================== LOADING ===================
function LoadingScreen({ user }: { user?: TgUser }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1020] via-[#0b0f1a] to-[#0a0d16] text-white flex items-center justify-center p-6">
      <div className="relative w-full max-w-[720px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10 p-10 md:p-14">
        <div className="absolute inset-0 opacity-[.18]" style={{
          backgroundImage:
            "radial-gradient(120px 120px at 10% 10%, rgba(120,170,255,.25), transparent 60%), radial-gradient(160px 140px at 90% 20%, rgba(120,255,210,.2), transparent 60%), radial-gradient(160px 160px at 50% 120%, rgba(180,120,255,.22), transparent 60%)",
        }} />
        <div className="flex items-center gap-3 text-white/90">
          <TelegramIcon className="w-6 h-6" />
          <span className="font-semibold tracking-wide">Spectra Market</span>
        </div>

        <div className="mt-10 flex flex-col items-center text-center gap-6">
          <Spinner />
          <h2 className="text-2xl md:text-3xl font-bold">Подождите… создаём профиль</h2>
          <div className="text-white/70">
            {user?.first_name ? (
              <>
                Привет, <span className="font-semibold text-white">{user.first_name}</span>!
              </>
            ) : (
              <>Считываем данные Telegram…</>
            )}
          </div>
          <ul className="text-sm text-white/60 space-y-1">
            <li>• Проверяем подпись (HMAC)</li>
            <li>• Создаём/обновляем профиль</li>
            <li>• Загружаем аватар и имя</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <div className="relative w-12 h-12">
      <div className="absolute inset-0 rounded-full border-4 border-white/15" />
      <div className="absolute inset-0 rounded-full border-4 border-white border-t-transparent animate-spin" />
    </div>
  );
}

// =================== MENU ===================
function MainMenu({ user, onLogout }: { user?: TgUser; onLogout: () => void }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1020] via-[#0b0f1a] to-[#0a0d16] text-white flex items-center justify-center p-6">
      <div className="relative w-full max-w-[920px] overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10 p-8 md:p-12">
        <div className="absolute inset-0 opacity-[.18]" style={{
          backgroundImage:
            "radial-gradient(120px 120px at 10% 10%, rgba(120,170,255,.25), transparent 60%), radial-gradient(160px 140px at 90% 20%, rgba(120,255,210,.2), transparent 60%), radial-gradient(160px 160px at 50% 120%, rgba(180,120,255,.22), transparent 60%)",
        }} />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-white/90">
            <TelegramIcon className="w-6 h-6" />
            <span className="font-semibold tracking-wide">Spectra Market</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm text-white/80 font-medium">
                {user?.first_name || "User"} {user?.last_name || ""}
              </div>
              <div className="text-xs text-white/60">@{user?.username || "username"}</div>
            </div>
            <Avatar src={user?.photo_url} />
          </div>
        </div>

        {/* Grid меню */}
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MenuCard title="Маркет" subtitle="Гифты и коллекции" icon="🛍️" onClick={() => alert("Маркет")} />
          <MenuCard title="Мой профиль" subtitle="Баланс, достижения" icon="👤" onClick={() => alert("Профиль")} />
          <MenuCard title="Мои покупки" subtitle="История подарков" icon="🎁" onClick={() => alert("Покупки")} />
          <MenuCard title="Сообщество" subtitle="Новости и чат" icon="💬" onClick={() => window.open("https://t.me/+gADPD5Z68f9kNTYy", "_blank")} />
          <MenuCard title="Поддержка" subtitle="Вопросы и помощь" icon="🛠️" onClick={() => alert("Поддержка")} />
          <MenuCard title="Выйти" subtitle="Завершить сессию" icon="🚪" onClick={onLogout} />
        </div>
      </div>
    </div>
  );
}

function Avatar({ src }: { src?: string }) {
  return (
    <div className="w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/20 bg-white/10">
      {src ? (
        <img src={src} alt="avatar" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full grid place-items-center text-white/60">TG</div>
      )}
    </div>
  );
}

function MenuCard({ title, subtitle, icon, onClick }: { title: string; subtitle: string; icon: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group text-left p-5 rounded-2xl ring-1 ring-white/10 bg-white/5 hover:bg-white/10 transition relative overflow-hidden">
      <div className="absolute -inset-1 opacity-0 group-hover:opacity-100 bg-gradient-to-br from-white/10 to-transparent blur-xl transition" />
      <div className="relative flex items-center gap-4">
        <div className="text-2xl">{icon}</div>
        <div>
          <div className="font-semibold text-white">{title}</div>
          <div className="text-sm text-white/70">{subtitle}</div>
        </div>
      </div>
    </button>
  );
}

// ===== DEMOS =====
export function Demo_EmulatedAuth() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return (
    <div className="p-4">
      <div className="text-xs text-white/70 mb-2">Demo: автоэмуляция авторизации через 600мс</div>
      <TelegramAuthSplash_Auto />
    </div>
  );
}

function TelegramAuthSplash_Auto() {
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAuto(true), 600);
    return () => clearTimeout(id);
  }, []);
  return <TelegramAuthSplashInner autoLogin={auto} />;
}

function TelegramAuthSplashInner({ autoLogin }: { autoLogin?: boolean }) {
  const [autoDid, setAutoDid] = useState(false);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<"auth" | "loading" | "menu">("auth");
  const [user, setUser] = useState<TgUser | null>(null);

  useEffect(() => {
    if (autoLogin && !autoDid) {
      setAutoDid(true);
      setTimeout(() => {
        setUser({ id: 7, first_name: "Auto", username: "auto_demo" });
        setPhase("loading");
        setTimeout(() => setPhase("menu"), 800);
      }, 50);
    }
  }, [autoLogin, autoDid]);

  if (phase === "loading") return <LoadingScreen user={user || undefined} />;
  if (phase === "menu") return <MainMenu user={user || undefined} onLogout={() => { setUser(null); setPhase("auth"); }} />;

  return (
    <div className="min-h-[420px] bg-gradient-to-br from-[#0b1020] via-[#0b0f1a] to-[#0a0d16] text-white flex items-center justify-center p-6 rounded-2xl ring-1 ring-white/10">
      <div className="w-full max-w-[640px]">
        <Logo />
        <div className="mt-3 text-white/70">Демо без реального виджета Telegram</div>
        <div className="mt-4 flex gap-3">
          <button className="px-5 py-3 rounded-xl bg-white text-slate-900 font-bold text-lg" onClick={() => {
            setUser({ id: 1, first_name: "Demo", username: "demo_user" });
            setPhase("loading");
            setTimeout(() => setPhase("menu"), 800);
          }}>Continue</button>
          <button className="px-5 py-3 rounded-xl bg-white/10 ring-1 ring-white/20" onClick={() => window.open("https://t.me/+gADPD5Z68f9kNTYy", "_blank")}>Join our Telegram Community</button>
        </div>
      </div>
    </div>
  );
}

export function Demo_AuthNoBot() {
  // Просто рендерим основной экран: BOT_USERNAME не задан по умолчанию
  return <TelegramAuthSplash />;
}
