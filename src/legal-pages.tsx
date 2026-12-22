import { Button } from '@/components/ui/button';
// Impressum and Datenschutzerklärung, taken over from the previous website (thienlongparadies.de/impressum/).
// The privacy text must match what the site really does: change it together with consent.ts, the checkout and the reservation form.
import type {ReactNode} from 'react';
import {openConsent} from './consent';
import {paths, restaurant} from './landing-content';

const external = (href: string) => <a href={href} target="_blank" rel="noopener noreferrer">{href}</a>;

export function ImprintPage() {
  return <section className="rh-legal" lang="de">
    <h1>Impressum</h1>
    <h2>Gesetzliche Anbieterkennung</h2>
    <address>
      Thien Long Paradies<br/>Inh.: Van Tuy Doan<br/>Steuernr.: 64240/16376<br/>Adresse: {restaurant.street}<br/>89518 Heidenheim<br/>
      Tel.: <a href={restaurant.phoneHref}>0 73 21 – 9 25 10 54</a><br/>Tel. + Fax: 0 73 21 – 9 25 10 53<br/>E-Mail: <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
    </address>
    <h2>Haftung für Inhalte</h2>
    <p>Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen. Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.</p>
    <h2>Haftung für Links</h2>
    <p>Unser Angebot enthält Links zu externen Webseiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich. Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße überprüft. Rechtswidrige Inhalte waren zum Zeitpunkt der Verlinkung nicht erkennbar. Eine permanente inhaltliche Kontrolle der verlinkten Seiten ist jedoch ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Links umgehend entfernen.</p>
    <h2>Urheberrecht</h2>
    <p>Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers. Downloads und Kopien dieser Seite sind nur für den privaten, nicht kommerziellen Gebrauch gestattet. Soweit die Inhalte auf dieser Seite nicht vom Betreiber erstellt wurden, werden die Urheberrechte Dritter beachtet. Insbesondere werden Inhalte Dritter als solche gekennzeichnet. Sollten Sie trotzdem auf eine Urheberrechtsverletzung aufmerksam werden, bitten wir um einen entsprechenden Hinweis. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Inhalte umgehend entfernen.</p>
    <p><a href={paths.privacy}>Zur Datenschutzerklärung</a></p>
  </section>;
}

const privacy: [string, ReactNode[]][] = [
  ['Benennung der verantwortlichen Stelle', [
    <>Verantwortlich für die Datenverarbeitung auf dieser Website ist: Thien Long Paradies, Inh.: Van Tuy Doan, {restaurant.street}, 89518 Heidenheim, Tel.: <a href={restaurant.phoneHref}>{restaurant.phone}</a>, E-Mail: <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>.</>,
    'Die verantwortliche Stelle entscheidet allein oder gemeinsam mit anderen über die Zwecke und Mittel der Verarbeitung von personenbezogenen Daten (z. B. Namen, Kontaktdaten o. Ä.).',
  ]],
  ['Widerruf Ihrer Einwilligung zur Datenverarbeitung', ['Nur mit Ihrer ausdrücklichen Einwilligung sind einige Vorgänge der Datenverarbeitung möglich. Ein Widerruf Ihrer bereits erteilten Einwilligung ist jederzeit möglich. Für den Widerruf genügt eine formlose Mitteilung per E-Mail. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Datenverarbeitung bleibt vom Widerruf unberührt.']],
  ['Recht auf Beschwerde bei der zuständigen Aufsichtsbehörde', [<>Als Betroffener steht Ihnen im Falle eines datenschutzrechtlichen Verstoßes ein Beschwerderecht bei der zuständigen Aufsichtsbehörde zu. Zuständige Aufsichtsbehörde bezüglich datenschutzrechtlicher Fragen ist der Landesdatenschutzbeauftragte des Bundeslandes, in dem sich der Sitz unseres Unternehmens befindet. Der folgende Link stellt eine Liste der Datenschutzbeauftragten sowie deren Kontaktdaten bereit: {external('https://www.bfdi.bund.de/DE/Infothek/Anschriften_Links/anschriften_links-node.html')}.</>]],
  ['Recht auf Datenübertragbarkeit', ['Ihnen steht das Recht zu, Daten, die wir auf Grundlage Ihrer Einwilligung oder in Erfüllung eines Vertrags automatisiert verarbeiten, an sich oder an Dritte aushändigen zu lassen. Die Bereitstellung erfolgt in einem maschinenlesbaren Format. Sofern Sie die direkte Übertragung der Daten an einen anderen Verantwortlichen verlangen, erfolgt dies nur, soweit es technisch machbar ist.']],
  ['Recht auf Auskunft, Berichtigung, Sperrung, Löschung', ['Sie haben jederzeit im Rahmen der geltenden gesetzlichen Bestimmungen das Recht auf unentgeltliche Auskunft über Ihre gespeicherten personenbezogenen Daten, Herkunft der Daten, deren Empfänger und den Zweck der Datenverarbeitung und ggf. ein Recht auf Berichtigung, Sperrung oder Löschung dieser Daten. Diesbezüglich und auch zu weiteren Fragen zum Thema personenbezogene Daten können Sie sich jederzeit über die im Impressum aufgeführten Kontaktmöglichkeiten an uns wenden.']],
  ['SSL- bzw. TLS-Verschlüsselung', ['Aus Sicherheitsgründen und zum Schutz der Übertragung vertraulicher Inhalte, die Sie an uns als Seitenbetreiber senden, nutzt unsere Website eine SSL- bzw. TLS-Verschlüsselung. Damit sind Daten, die Sie über diese Website übermitteln, für Dritte nicht mitlesbar. Sie erkennen eine verschlüsselte Verbindung an der „https://“ Adresszeile Ihres Browsers und am Schloss-Symbol in der Browserzeile.']],
  ['Server-Log-Dateien', [
    'In Server-Log-Dateien erhebt und speichert der Provider der Website automatisch Informationen, die Ihr Browser automatisch an uns übermittelt. Dies sind: Browsertyp und Browserversion, verwendetes Betriebssystem, Referrer URL, Hostname des zugreifenden Rechners, Uhrzeit der Serveranfrage und IP-Adresse.',
    'Es findet keine Zusammenführung dieser Daten mit anderen Datenquellen statt. Grundlage der Datenverarbeitung bildet Art. 6 Abs. 1 lit. b DSGVO, der die Verarbeitung von Daten zur Erfüllung eines Vertrags oder vorvertraglicher Maßnahmen gestattet.',
  ]],
  ['Online-Bestellung', [
    'Wenn Sie online bestellen, verarbeiten wir Ihren Namen, Ihre Telefonnummer, Ihre Adresse, Ihre Anmerkungen und die bestellten Gerichte, um die Bestellung vorzubereiten und Sie bei Rückfragen zu erreichen. Bis zum Absenden liegt Ihr Warenkorb nur im Speicher Ihres Browsers.',
    'Personenbezogene Daten werden an Dritte nur übermittelt, sofern eine Notwendigkeit im Rahmen der Vertragsabwicklung besteht. Eine weitergehende Übermittlung der Daten findet nicht statt bzw. nur dann, wenn Sie dieser ausdrücklich zugestimmt haben. Grundlage für die Datenverarbeitung ist Art. 6 Abs. 1 lit. b DSGVO, der die Verarbeitung von Daten zur Erfüllung eines Vertrags oder vorvertraglicher Maßnahmen gestattet.',
  ]],
  ['Tischreservierung und Anfragen per E-Mail', [
    'Das Reservierungsformular überträgt keine Daten an unsere Website. Es bereitet eine E-Mail in Ihrem eigenen Mailprogramm vor, die Sie selbst absenden. Ihre Angaben aus der E-Mail verarbeiten wir, um Ihre Anfrage zu bearbeiten und für Anschlussfragen bereitzustehen (Art. 6 Abs. 1 lit. b DSGVO). Eine Weitergabe dieser Daten findet ohne Ihre Einwilligung nicht statt.',
    'Die Daten verbleiben bei uns, bis Sie uns zur Löschung auffordern oder keine Notwendigkeit der Datenspeicherung mehr besteht. Zwingende gesetzliche Bestimmungen, insbesondere Aufbewahrungsfristen, bleiben unberührt.',
  ]],
  ['Cookies und Speicherung im Browser', [
    'Unsere Website verwendet Cookies und den Speicher Ihres Browsers. Cookies sind kleine Textdateien, die Ihr Webbrowser auf Ihrem Endgerät speichert. Sie helfen uns dabei, unser Angebot nutzerfreundlicher, effektiver und sicherer zu machen.',
    'Notwendig sind die gewählte Sprache, der Warenkorb (bis zum Schließen des Browser-Tabs) und Ihre Cookie-Auswahl. Grundlage ist § 25 Abs. 2 Nr. 2 TDDDG und Art. 6 Abs. 1 lit. f DSGVO: Wir haben ein berechtigtes Interesse an der technisch fehlerfreien und reibungslosen Bereitstellung unserer Dienste.',
    <>Cookies für Statistik und Werbung setzen wir nur, wenn Sie zustimmen (§ 25 Abs. 1 TDDDG, Art. 6 Abs. 1 lit. a DSGVO). Vorher wird nichts von Google geladen. Nach zwölf Monaten fragen wir erneut. Ihre Auswahl können Sie jederzeit ändern oder widerrufen: <Button variant="ghost" type="button" className="rh-link" onClick={openConsent}>Cookie-Einstellungen öffnen</Button>.</>,
    'Mit einem modernen Webbrowser können Sie das Setzen von Cookies überwachen, einschränken oder unterbinden. Viele Webbrowser lassen sich so konfigurieren, dass Cookies mit dem Schließen des Programms von selbst gelöscht werden. Die Deaktivierung von Cookies kann eine eingeschränkte Funktionalität unserer Website zur Folge haben.',
  ]],
  ['Google Analytics', [
    'Mit Ihrer Einwilligung verwendet unsere Website Funktionen des Webanalysedienstes Google Analytics. Anbieter ist die Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Google Analytics verwendet Cookies, die eine Analyse der Website-Benutzung ermöglichen. Die erzeugten Informationen können an Server von Google in den USA übermittelt und dort gespeichert werden.',
    'IP-Anonymisierung: Google kürzt Ihre IP-Adresse innerhalb von Mitgliedstaaten der Europäischen Union oder in anderen Vertragsstaaten des Abkommens über den Europäischen Wirtschaftsraum vor der Übermittlung in die USA. In unserem Auftrag wird Google diese Informationen benutzen, um Ihre Nutzung der Website auszuwerten, um Reports über Websiteaktivitäten zu erstellen und um weitere mit der Websitenutzung und der Internetnutzung verbundene Dienstleistungen gegenüber uns zu erbringen.',
    'Demografische Merkmale: Mit dieser Funktion lassen sich Berichte erstellen, die Aussagen zu Alter, Geschlecht und Interessen der Seitenbesucher enthalten. Eine Zuordnung der Daten zu einer bestimmten Person ist nicht möglich. Sie können diese Funktion jederzeit über die Anzeigeneinstellungen in Ihrem Google-Konto deaktivieren.',
    <>Sie können die Erfassung jederzeit über die Cookie-Einstellungen beenden oder das Browser-Plugin von Google installieren: {external('https://tools.google.com/dlpage/gaoptout?hl=de')}. Einzelheiten zum Umgang mit Nutzerdaten: {external('https://support.google.com/analytics/answer/6004245?hl=de')}.</>,
  ]],
  ['Google Ads', [
    'Mit Ihrer Einwilligung nutzen wir Google Ads, ebenfalls ein Dienst der Google Ireland Limited. Kommen Sie über eine unserer Anzeigen auf diese Website, setzt Google ein Cookie, mit dem wir messen können, ob die Anzeige zu einem Anruf, einer Routenabfrage, einer Reservierungsanfrage oder einer Bestellung geführt hat. Bei einer Bestellung übermitteln wir dafür Bestellnummer und Gesamtbetrag, aber keine Namen, Telefonnummern oder Gerichte. Wir erhalten nur zusammengefasste Zahlen und können Sie damit nicht persönlich identifizieren.',
    'Mit Remarketing kann Google Ihnen unsere Anzeigen später auch auf anderen Websites zeigen. Daten können dabei in die USA übermittelt werden.',
    <>Datenschutzerklärung von Google: {external('https://policies.google.com/privacy?hl=de')}. Personalisierte Werbung können Sie in Ihrem Google-Konto abschalten: {external('https://adssettings.google.com/authenticated')}.</>,
  ]],
  ['Google Maps und soziale Netzwerke', ['Für Anfahrt, Instagram und Facebook setzen wir nur Links. Erst wenn Sie einen Link anklicken, öffnet sich die Seite des jeweiligen Anbieters, für die dessen Datenschutzerklärung gilt.']],
];

export function PrivacyPage() {
  return <section className="rh-legal" lang="de">
    <h1>Datenschutzerklärung</h1>
    <p>Allgemeiner Hinweis und Pflichtinformationen</p>
    {privacy.map(([title, paragraphs]) => <div key={title}><h2>{title}</h2>{paragraphs.map((text, index) => <p key={index}>{text}</p>)}</div>)}
  </section>;
}
