import { describe, expect, it } from "vitest";
import { buildCalendar, type CalendarGroup } from "./calendar.js";

const group: CalendarGroup = {
  name: "Família, Natal; 2026",
  event_date: "2026-12-31",
  budget_cents: 15000,
  notes: "Na casa da vó\nLevar sobremesa",
  invite_code: "K7M2QX9A",
};

const now = new Date("2026-11-21T12:00:00Z");
const link =
  "https://www.entramigos.com.br/participant/fe0587a1-7a04-4c9b-8faa-ce3313200b15";

function unfold(ics: string) {
  return ics.replace(/\r\n /g, "");
}

describe("buildCalendar", () => {
  it("usa os textos do amigo das cores", () => {
    const ics = unfold(
      buildCalendar({ ...group, game: "colors" }, link, "pt", now),
    );
    expect(ics).toContain(
      "SUMMARY:Amigo das cores: Família\\, Natal\\; 2026 🎁\r\n",
    );
    expect(ics).toContain("Até R$");
    expect(ics).toContain("por presente");
    expect(ics).not.toContain("amigo secreto");
  });

  it("usa os textos do amigo da onça", () => {
    const ics = unfold(
      buildCalendar({ ...group, game: "onca" }, link, "pt", now),
    );
    expect(ics).toContain(
      "SUMMARY:Amigo da onça: Família\\, Natal\\; 2026 🎁\r\n",
    );
    expect(ics).toContain("posição na fila");
    expect(ics).not.toContain("amigo secreto");
  });

  it("cria um evento de dia inteiro na data da troca", () => {
    const ics = unfold(buildCalendar(group, link, "pt", now));
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics).toContain("DTSTAMP:20261121T120000Z\r\n");
    expect(ics).toContain("UID:k7m2qx9a@entramigos.com.br\r\n");
    expect(ics).toContain("TRIGGER:-PT15H\r\n");
  });

  it("substitui o evento antigo quando adicionado de novo", () => {
    const first = buildCalendar(group, link, "pt", now);
    const later = buildCalendar(
      { ...group, event_date: "2026-12-30" },
      link,
      "pt",
      new Date("2026-11-25T12:00:00Z"),
    );
    const sequence = (ics: string) => Number(ics.match(/SEQUENCE:(\d+)/)?.[1]);
    expect(later).toContain("UID:k7m2qx9a@entramigos.com.br");
    expect(sequence(later)).toBeGreaterThan(sequence(first));
  });

  it("escapa texto e inclui valor e observações", () => {
    const ics = unfold(buildCalendar(group, link, "pt", now));
    expect(ics).toContain(
      "SUMMARY:Amigo secreto: Família\\, Natal\\; 2026 🎁\r\n",
    );
    expect(ics).toContain(
      "Presente de até R$\u00a0150\\n\\nNa casa da vó\\nLevar sobremesa\\n\\n",
    );
  });

  it("inclui o link pessoal na descrição e no campo de URL", () => {
    const ics = unfold(buildCalendar(group, link, "pt", now));
    expect(ics).toContain(`URL:${link}\r\n`);
    expect(ics).toContain(`lista de desejos:\\n${link}`);
  });

  it("quebra linhas longas em até 75 bytes", () => {
    const ics = buildCalendar(
      { ...group, notes: "á".repeat(200) },
      link,
      "en",
      now,
    );
    const encoder = new TextEncoder();
    for (const line of ics.split("\r\n"))
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    expect(unfold(ics)).toContain("á".repeat(200));
    expect(ics).toContain("Secret santa");
  });

  it("termina com CRLF", () => {
    expect(
      buildCalendar(group, link, "pt", now).endsWith("END:VCALENDAR\r\n"),
    ).toBe(true);
  });
});
