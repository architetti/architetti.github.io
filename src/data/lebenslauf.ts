// Lebenslauf – Wortlaut 1:1 aus inhalte/lebenslauf/Lebenslauf_Jo_Chirchietti_Muster.docx (Runde 5, Punkt 12).
// Hat Vorrang vor inhalte/ueber-mich/*.md. Im docx rot markiert (hier wie normaler Text übernommen, Jo entscheidet):
// die vier Stichpunkte im KURZPROFIL (siehe ROT unten) und das Datum „Köln, 25.10.2026“ (Briefschluss, nicht übernommen).
// Nicht übernommen: Bilder aus dem docx (Bewerbungsfoto u. a.), Zeile „Portfolio: sites.google.com/view/chirchietti“ (= alte Website).

export interface Eintrag { zeit: string; titel?: string; zeilen?: string[]; punkte?: string[] }
export interface Abschnitt { id: string; titel: string; punkte?: string[]; eintraege?: Eintrag[] }

export const kopf = {
  name: 'Jo Chirchietti',
  rolle: 'Masterstudent der Architektur, TH Köln',
  abschluss: 'Architektur B.A. | Master voraussichtlich 04/2027',
  linkedin: 'linkedin.com/in/jo-chirchietti-1a26521b3',
};

// im docx rot markiert
export const ROT = [
  'Vier Jahre Berufserfahrung in vier Architekturbüros, Schwerpunkt LPH 1 bis 6, Einblicke in LPH 7 und 8',
  'Ausführungsplanung in Allplan, Ausschreibung in ORCA AVA',
  'Masterarbeit „Wohnen und Arbeiten wieder unter einem Dach“: eine wiederholbare Typologie, die Wohnen und produzierendes Handwerk verbindet und ein Gewerbegebiet in Köln-Zollstock in ein urbanes Quartier umwandelt',
  'Verfügbar ab sofort in Teilzeitanstellung mit bis zu 24 Stunden pro Woche, nach dem Masterabschluss Vollzeit möglich',
];

export const abschnitte: Abschnitt[] = [
  { id: 'kurzprofil', titel: 'Kurzprofil', punkte: ROT },
  {
    id: 'hoehepunkte', titel: 'Höhepunkte',
    eintraege: [
      { zeit: 'Beruf', titel: 'DUS Rhein Lounge und DUS VIP Lounge, Flughafen Düsseldorf', zeilen: ['Neugestaltung bei laufendem Betrieb. Rhein Lounge: rund 935 m², rund 7 Mio. € Investition. Größtes Projekt bei Pischke Architekten.'] },
      { zeit: 'Studium', titel: 'Freitreppe am Ebertplatz, Köln', zeilen: ['Entwurfs- und Bauprojekt der TH Köln in Holz. Ausgezeichnet mit dem polis Award 2024 (2. Platz, Kategorie „Impulsgebende Phase 0“) und dem DesignBuildXchange Award 2024.'] },
    ],
  },
  {
    id: 'berufserfahrung', titel: 'Berufserfahrung',
    eintraege: [
      {
        zeit: '05/2026 – 10/2026', titel: 'Römer Kögeler und Partner Architekten, Köln', zeilen: ['Projektassistent, Teilzeit'],
        punkte: [
          'Umbau des Neumarktquartiers der Sparkasse KölnBonn: Ausführungsplanung eines Fahrradparkhauses (Bikesafe) in Stahlbauweise mit innenliegender Parktechnik von Wöhr und begrünter Fassade',
          'Erstellung und Einreichung eines Tekturantrags',
        ],
      },
      {
        zeit: '11/2024 – 11/2025', titel: 'Pischke Architekten, Köln', zeilen: ['Projektassistent, Vollzeit'],
        punkte: [
          'DUS Rhein Lounge und DUS VIP Lounge: Ausführungsplanung (LPH 5) in Allplan für den Innenausbau und massive Möbel, Bemusterung von Materialien und Oberflächen',
          'Leistungsverzeichnisse für Möbel (LPH 6) in ORCA AVA',
          'Weitere Projekte: Umbau der WC-Anlagen am Flughafen Düsseldorf (LPH 5), Bestandspläne und Teilungserklärung für einen privaten Bauherrn (LPH 1 bis 4)',
          'Einführung KI-gestützter Werkzeuge angestoßen und als interner Ansprechpartner Team und Praktikanten fachlich betreut',
        ],
      },
      {
        zeit: '01/2024 – 10/2024', titel: 'Architekt Markus Würker, Königswinter', zeilen: ['Freier Mitarbeiter, Teilzeit, eigenverantwortlich und ortsunabhängig'],
        punkte: [
          'Entwurf und Vorplanung: Rettungswache mit Machbarkeitsstudie, Dachgeschossausbau, Mehrfamilienhäuser',
          '3D-Modellierung und Visualisierungen für Bauherren in Rhino und Photoshop',
        ],
      },
      {
        zeit: '03/2022 – 09/2023', titel: 'Mronz und Schaefer Architekten, Köln', zeilen: ['Entwurfsmitarbeiter, Wohnungsbau und Wettbewerbe', 'Vollzeit 03/2022 – 09/2022, Teilzeit 09/2022 – 09/2023'],
        punkte: [
          'West.Side.Trio Bonn (Instone): Vorplanung bis Genehmigungsplanung',
          'Erarbeitung eines projektbezogenen Leitdetailkatalogs in Abstimmung mit Tragwerksplanung und Bauphysik',
          'Mark Twain Village Heidelberg: Mitarbeit an der Ausführungsplanung (LPH 5)',
        ],
      },
    ],
  },
  {
    id: 'ausbildung', titel: 'Ausbildung',
    eintraege: [
      { zeit: '09/2022 – heute', titel: 'Master of Arts Architektur, TH Köln', zeilen: ['Abschluss voraussichtlich 04/2027 | Schwerpunkt: Strategien des Entwerfens und Konstruierens', 'Vertiefungen: Städtebauliche Theorien und Verfahren, Entwurfsstrategien, nachhaltige Architektur'] },
      { zeit: '09/2015 – 07/2021', titel: 'Bachelor of Arts Architektur, TH Köln', zeilen: ['Abschlussnote 1,9 | Bachelorarbeit 1,7', 'Arbeitsprobe: Bachelorarbeit „Siefengebirge“, schwimmendes Rheinbad an der Kennedybrücke, Bonn-Beuel'] },
      { zeit: '09/2011 – 06/2014', titel: 'Fachhochschulreife für Gestaltung und Handwerk, Glasfachschule Rheinbach' },
    ],
  },
  {
    id: 'praktika', titel: 'Praktika',
    eintraege: [
      { zeit: '11/2021 – 02/2022', titel: 'Lukas Baumewerd Architekt BDA, Köln' },
      { zeit: '02/2020 – 03/2020', titel: 'Architekturbüro Schilling, Köln: freiwilliges Praktikum in den Semesterferien' },
      { zeit: '01/2015 – 07/2015', titel: 'Schreinerei Brassel, Ittenbach: Möbelbau und Innenausbau' },
      { zeit: '10/2010 – 02/2013', titel: 'Erste Praxis während der Schulzeit: Architekturbüro Beisel, Ittenbach, und Bühnenbild am Jungen Theater Bonn' },
    ],
  },
  {
    id: 'kenntnisse', titel: 'Kenntnisse',
    eintraege: [
      { zeit: 'Schwerpunkte', titel: 'Holz- und Holzhybridbau, Quartiersentwicklung und Bauplanungsrecht (BauNVO), Entwerfen und Bauen im Maßstab 1:1' },
      { zeit: 'Ziel', titel: 'Studium in die Praxis einbringen: nachhaltiges Bauen mit Holz wie bei der Freitreppe und der Bachelorarbeit, Weiterentwicklung bestehender Quartiere wie in der Masterarbeit.' },
      { zeit: 'Grundkenntnisse', titel: 'HOAI, BIM, DIN 276, BauO NRW, DIN 18040, Brandschutz' },
      { zeit: 'Software', titel: 'Allplan, Rhino, ORCA AVA, Photoshop, InDesign, Illustrator, MS Office, KI-Werkzeuge' },
      { zeit: 'Sprachen', titel: 'Deutsch (Muttersprache), Englisch (B2), Italienisch (Grundkenntnisse)' },
    ],
  },
  {
    id: 'wettbewerbe', titel: 'Wettbewerbe und Ausstellungen',
    eintraege: [
      // N17: Einträge ergänzt, bestehende (Piazze di Torino, ReThinking Zanders, Raum für Trauer) mit den Angaben zusammengeführt – keine Dopplungen
      { zeit: '2024', titel: 'polis Award 2024, 2. Platz – „Impulsgebende Phase 0“', zeilen: ['Freitreppe Ebertplatz, Köln'] },
      { zeit: '2024', titel: 'DesignBuildXchange Award 2024', zeilen: ['Freitreppe Ebertplatz, Köln (Kooperationsprojekt, gefördert durch Baukultur NRW)'] },
      { zeit: 'Juli – Aug. 2023', titel: 'Ausstellung „Piazze di Torino“', zeilen: ['Stiftung für Kunst und Baukultur Britta und Ulrich Findeisen'] },
      { zeit: 'Juni 2023', titel: '„ReThinking Zanders – Studierende denken Stadt“', zeilen: ['Projektpräsentation | Haus der Architektur Köln'] },
      { zeit: 'Mai 2023', titel: 'Ausstellung Zanders-Areal, Bergisch Gladbach', zeilen: ['Projektpräsentation | Öffentliche Veranstaltung'] },
      { zeit: '2021', titel: 'Iserlohner Haken Award 2021', zeilen: ['Eigeninitiative'] },
      { zeit: '2019', titel: 'Raum für Trauer – Ideen für den Friedhof der Zukunft, Offener Ideenwettbewerb Hamburg 2019, Endrunde', zeilen: ['Semesterarbeit, freiwillige Teilnahme'] },
    ],
  },
  {
    id: 'nebentaetigkeiten', titel: 'Nebentätigkeiten',
    eintraege: [
      { zeit: '08/2012 – 09/2019', titel: 'Gastronomie, Bonn: Barkeeper in der Bellini Bar, im TAO Bar & Restaurant vom Barkeeper zur Barleitung mit Personalführung (ab 2015)' },
    ],
  },
  {
    id: 'engagement', titel: 'Engagement und Interessen',
    eintraege: [
      { zeit: '2009 – 2011', titel: 'Ehrenamtliche Leitung einer Fußball-Jugendabteilung gemeinsam mit Freunden: vier Mannschaften mit Jungen und Mädchen von 4 bis 7 Jahren. Zum Saisonabschluss feierten wir jedes Jahr die Meisterschaft mit Kindern und Eltern.' },
      { zeit: 'Interessen', titel: 'Zeichnen, Schach, Architektur- und Designausstellungen, Städtereisen zum Entdecken neuer und alter Architektur' },
    ],
  },
];
