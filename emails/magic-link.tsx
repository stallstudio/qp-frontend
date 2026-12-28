import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

// Email de connexion « magic link ». Reprend l'architecture des templates de
// l'administration (react-email + objet `translations` + getEmailSubject +
// bannière/styles inline). Sans mot de passe : un seul lien à usage unique.

const translations = {
  fr: {
    subject: "Votre lien de connexion Queue Park",
    preview: "Connectez-vous à Queue Park en un clic",
    greeting: "Bonjour,",
    intro:
      "Cliquez sur le bouton ci-dessous pour vous connecter à votre compte Queue Park. Ce lien est valable une seule fois et expire prochainement.",
    button: "Se connecter",
    fallback:
      "Si le bouton ne fonctionne pas, copiez-collez ce lien dans votre navigateur :",
    ignore:
      "Vous n'avez pas demandé cette connexion ? Ignorez simplement cet email, aucun compte ne sera créé ou modifié.",
    teamSignature: "L'équipe Queue Park",
    footer: "Cet email vous a été envoyé suite à une demande de connexion sur Queue Park.",
  },
  en: {
    subject: "Your Queue Park sign-in link",
    preview: "Sign in to Queue Park in one click",
    greeting: "Hello,",
    intro:
      "Click the button below to sign in to your Queue Park account. This link can be used once and expires soon.",
    button: "Sign in",
    fallback: "If the button doesn't work, copy and paste this link into your browser:",
    ignore:
      "Didn't request this sign-in? Simply ignore this email — no account will be created or changed.",
    teamSignature: "The Queue Park Team",
    footer: "This email was sent following a sign-in request on Queue Park.",
  },
  // Les autres langues reprennent le registre et les termes du site
  // (messages/{locale}.json, namespace `auth`) : tutoiement là où le site
  // tutoie, « Anmeldelink », « enlace de acceso », « ログインリンク »…
  de: {
    subject: "Dein Anmeldelink für Queue Park",
    preview: "Melde dich mit einem Klick bei Queue Park an",
    greeting: "Hallo,",
    intro:
      "Klicke auf die Schaltfläche unten, um dich bei deinem Queue-Park-Konto anzumelden. Der Link kann nur einmal verwendet werden und läuft bald ab.",
    button: "Anmelden",
    fallback:
      "Falls die Schaltfläche nicht funktioniert, kopiere diesen Link in deinen Browser:",
    ignore:
      "Du hast diese Anmeldung nicht angefordert? Ignoriere diese E-Mail einfach – es wird kein Konto erstellt oder geändert.",
    teamSignature: "Dein Queue-Park-Team",
    footer:
      "Diese E-Mail wurde aufgrund einer Anmeldeanfrage bei Queue Park gesendet.",
  },
  ja: {
    subject: "Queue Park のログインリンク",
    preview: "ワンクリックで Queue Park にログイン",
    greeting: "こんにちは。",
    intro:
      "下のボタンをクリックして、Queue Park のアカウントにログインしてください。このリンクは1回限り有効で、まもなく期限切れになります。",
    button: "ログイン",
    fallback:
      "ボタンが機能しない場合は、次のリンクをコピーしてブラウザに貼り付けてください：",
    ignore:
      "このログインに心当たりがない場合は、このメールを無視してください。アカウントが作成・変更されることはありません。",
    teamSignature: "Queue Park チーム",
    footer: "このメールは Queue Park でのログインリクエストにより送信されました。",
  },
  es: {
    subject: "Tu enlace de acceso a Queue Park",
    preview: "Inicia sesión en Queue Park con un clic",
    greeting: "Hola,",
    intro:
      "Haz clic en el botón de abajo para iniciar sesión en tu cuenta de Queue Park. Este enlace solo se puede usar una vez y caduca pronto.",
    button: "Iniciar sesión",
    fallback:
      "Si el botón no funciona, copia y pega este enlace en tu navegador:",
    ignore:
      "¿No has solicitado este acceso? Simplemente ignora este correo: no se creará ni se modificará ninguna cuenta.",
    teamSignature: "El equipo de Queue Park",
    footer:
      "Este correo se ha enviado tras una solicitud de inicio de sesión en Queue Park.",
  },
  nl: {
    subject: "Je aanmeldlink voor Queue Park",
    preview: "Meld je met één klik aan bij Queue Park",
    greeting: "Hallo,",
    intro:
      "Klik op de knop hieronder om je aan te melden bij je Queue Park-account. Deze link kan maar één keer worden gebruikt en verloopt binnenkort.",
    button: "Aanmelden",
    fallback: "Werkt de knop niet? Kopieer en plak deze link in je browser:",
    ignore:
      "Heb je deze aanmelding niet aangevraagd? Negeer deze e-mail dan gewoon — er wordt geen account aangemaakt of gewijzigd.",
    teamSignature: "Het Queue Park-team",
    footer: "Deze e-mail is verstuurd na een aanmeldverzoek op Queue Park.",
  },
  it: {
    subject: "Il tuo link di accesso a Queue Park",
    preview: "Accedi a Queue Park con un clic",
    greeting: "Ciao,",
    intro:
      "Fai clic sul pulsante qui sotto per accedere al tuo account Queue Park. Il link può essere usato una sola volta e scade a breve.",
    button: "Accedi",
    fallback:
      "Se il pulsante non funziona, copia e incolla questo link nel browser:",
    ignore:
      "Non hai richiesto questo accesso? Ignora semplicemente questa email: nessun account verrà creato o modificato.",
    teamSignature: "Il team di Queue Park",
    footer:
      "Questa email è stata inviata in seguito a una richiesta di accesso su Queue Park.",
  },
  ko: {
    subject: "Queue Park 로그인 링크",
    preview: "클릭 한 번으로 Queue Park에 로그인하세요",
    greeting: "안녕하세요,",
    intro:
      "아래 버튼을 클릭하여 Queue Park 계정에 로그인하세요. 이 링크는 한 번만 사용할 수 있으며 곧 만료됩니다.",
    button: "로그인",
    fallback:
      "버튼이 작동하지 않으면 아래 링크를 복사하여 브라우저에 붙여 넣으세요:",
    ignore:
      "로그인을 요청하지 않으셨나요? 이 이메일은 무시하셔도 됩니다. 계정이 생성되거나 변경되지 않습니다.",
    teamSignature: "Queue Park 팀",
    footer: "이 이메일은 Queue Park 로그인 요청에 따라 발송되었습니다.",
  },
  vi: {
    subject: "Liên kết đăng nhập Queue Park của bạn",
    preview: "Đăng nhập Queue Park chỉ với một cú nhấp",
    greeting: "Xin chào,",
    intro:
      "Nhấp vào nút bên dưới để đăng nhập vào tài khoản Queue Park của bạn. Liên kết này chỉ dùng được một lần và sẽ sớm hết hạn.",
    button: "Đăng nhập",
    fallback:
      "Nếu nút không hoạt động, hãy sao chép và dán liên kết này vào trình duyệt:",
    ignore:
      "Bạn không yêu cầu đăng nhập? Chỉ cần bỏ qua email này — không có tài khoản nào được tạo hay thay đổi.",
    teamSignature: "Đội ngũ Queue Park",
    footer: "Email này được gửi theo một yêu cầu đăng nhập trên Queue Park.",
  },
  sv: {
    subject: "Din inloggningslänk till Queue Park",
    preview: "Logga in på Queue Park med ett klick",
    greeting: "Hej,",
    intro:
      "Klicka på knappen nedan för att logga in på ditt Queue Park-konto. Länken kan bara användas en gång och slutar snart att gälla.",
    button: "Logga in",
    fallback:
      "Om knappen inte fungerar kopierar du länken och klistrar in den i webbläsaren:",
    ignore:
      "Har du inte begärt den här inloggningen? Ignorera bara mejlet – inget konto skapas eller ändras.",
    teamSignature: "Queue Park-teamet",
    footer: "Det här mejlet skickades efter en inloggningsbegäran på Queue Park.",
  },
  pl: {
    subject: "Twój link do logowania w Queue Park",
    preview: "Zaloguj się do Queue Park jednym kliknięciem",
    greeting: "Cześć,",
    intro:
      "Kliknij przycisk poniżej, aby zalogować się na swoje konto Queue Park. Link jest jednorazowy i wkrótce wygaśnie.",
    button: "Zaloguj się",
    fallback:
      "Jeśli przycisk nie działa, skopiuj ten link i wklej go do przeglądarki:",
    ignore:
      "Jeśli to nie Ty prosisz o zalogowanie, po prostu zignoruj tę wiadomość — żadne konto nie zostanie utworzone ani zmienione.",
    teamSignature: "Zespół Queue Park",
    footer:
      "Ta wiadomość została wysłana w odpowiedzi na prośbę o zalogowanie w Queue Park.",
  },
  ru: {
    subject: "Ваша ссылка для входа в Queue Park",
    preview: "Войдите в Queue Park в один клик",
    greeting: "Здравствуйте!",
    intro:
      "Нажмите кнопку ниже, чтобы войти в свой аккаунт Queue Park. Ссылка одноразовая и скоро перестанет действовать.",
    button: "Войти",
    fallback:
      "Если кнопка не работает, скопируйте эту ссылку и вставьте её в адресную строку браузера:",
    ignore:
      "Если вы не запрашивали вход, просто проигнорируйте это письмо — аккаунт не будет создан или изменён.",
    teamSignature: "Команда Queue Park",
    footer:
      "Это письмо отправлено в ответ на запрос на вход в Queue Park.",
  },
  zh: {
    subject: "你的 Queue Park 登录链接",
    preview: "一键登录 Queue Park",
    greeting: "你好：",
    intro:
      "点击下方按钮登录你的 Queue Park 账号。此链接仅可使用一次，并将很快失效。",
    button: "登录",
    fallback: "如果按钮无法使用，请将以下链接复制并粘贴到浏览器中：",
    ignore:
      "如果这不是你发起的登录请求，请忽略此邮件，不会创建或更改任何账号。",
    teamSignature: "Queue Park 团队",
    footer: "此邮件因 Queue Park 上的登录请求而发送。",
  },
  da: {
    subject: "Dit login-link til Queue Park",
    preview: "Log ind på Queue Park med ét klik",
    greeting: "Hej,",
    intro:
      "Klik på knappen nedenfor for at logge ind på din Queue Park-konto. Linket kan kun bruges én gang og udløber snart.",
    button: "Log ind",
    fallback:
      "Hvis knappen ikke virker, så kopiér linket og indsæt det i din browser:",
    ignore:
      "Har du ikke bedt om at logge ind? Så ignorer bare denne mail – der bliver ikke oprettet eller ændret nogen konto.",
    teamSignature: "Queue Park-teamet",
    footer: "Denne mail blev sendt efter en anmodning om login på Queue Park.",
  },
  pt: {
    subject: "O teu link de acesso ao Queue Park",
    preview: "Inicia sessão no Queue Park com um clique",
    greeting: "Olá,",
    intro:
      "Clica no botão abaixo para iniciar sessão na tua conta Queue Park. Este link só pode ser usado uma vez e expira em breve.",
    button: "Iniciar sessão",
    fallback:
      "Se o botão não funcionar, copia e cola este link no teu navegador:",
    ignore:
      "Não pediste este acesso? Ignora simplesmente este e-mail — nenhuma conta será criada ou alterada.",
    teamSignature: "A equipa Queue Park",
    footer:
      "Este e-mail foi enviado na sequência de um pedido de início de sessão no Queue Park.",
  },
};

type Lang = keyof typeof translations;

// Langue non traduite (ou inconnue) : anglais.
function resolveLang(locale: string): Lang {
  return locale in translations ? (locale as Lang) : "en";
}

export function getMagicLinkSubject(locale: string): string {
  return translations[resolveLang(locale)].subject;
}

interface MagicLinkEmailProps {
  url: string;
  locale: string;
}

export default function MagicLinkEmail({
  url = "https://queue-park.com",
  locale = "en",
}: MagicLinkEmailProps) {
  const lang = resolveLang(locale);
  const t = translations[lang];

  return (
    <Html lang={lang}>
      <Head />
      <Preview>{t.preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Img
            src="https://queue-park.com/mail_cover.png"
            width="600"
            alt="Queue Park"
            style={banner}
          />

          <Section style={contentSection}>
            <Text style={greeting}>{t.greeting}</Text>
            <Text style={paragraph}>{t.intro}</Text>

            <Section style={buttonWrapper}>
              <Button href={url} style={button}>
                {t.button}
              </Button>
            </Section>

            <Text style={fallbackLabel}>{t.fallback}</Text>
            <Link href={url} style={fallbackLink}>
              {url}
            </Link>

            <Text style={ignoreText}>{t.ignore}</Text>
            <Text style={signature}>{t.teamSignature}</Text>
          </Section>

          <Section style={footerSection}>
            <Text style={footer}>{t.footer}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const main: React.CSSProperties = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif',
};

const container: React.CSSProperties = {
  backgroundColor: "#ffffff",
  margin: "0 auto",
  maxWidth: "600px",
  borderRadius: "8px",
  overflow: "hidden",
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
};

const banner: React.CSSProperties = {
  display: "block",
  width: "100%",
};

const contentSection: React.CSSProperties = {
  padding: "32px 40px",
};

const greeting: React.CSSProperties = {
  fontSize: "18px",
  fontWeight: "600",
  color: "#1a1a1a",
  marginBottom: "4px",
};

const paragraph: React.CSSProperties = {
  fontSize: "14px",
  lineHeight: "24px",
  color: "#4a4a4a",
};

const buttonWrapper: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "28px 0",
};

const button: React.CSSProperties = {
  backgroundColor: "#fa6b48",
  borderRadius: "8px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "600",
  textDecoration: "none",
  textAlign: "center" as const,
  padding: "12px 32px",
  display: "inline-block",
};

const fallbackLabel: React.CSSProperties = {
  fontSize: "13px",
  color: "#6b7280",
  margin: "0 0 4px 0",
};

const fallbackLink: React.CSSProperties = {
  fontSize: "13px",
  color: "#fa6b48",
  wordBreak: "break-all" as const,
};

const ignoreText: React.CSSProperties = {
  fontSize: "13px",
  lineHeight: "22px",
  color: "#6b7280",
  marginTop: "24px",
};

const signature: React.CSSProperties = {
  fontSize: "14px",
  color: "#4a4a4a",
  marginTop: "16px",
};

const footerSection: React.CSSProperties = {
  backgroundColor: "#f8f9fa",
  padding: "20px 40px",
  textAlign: "center" as const,
};

const footer: React.CSSProperties = {
  fontSize: "12px",
  color: "#9ca3af",
  margin: "0",
};
