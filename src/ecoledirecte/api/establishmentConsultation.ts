/**
 * EcoleDirecte "Consultation" (CONSULTATION_ETABLISSEMENT) endpoints.
 *
 * Mirrors the web app's Consultation module, which lets staff browse every
 * class, group, room and teacher of the establishment(s), plus per-entity
 * timetables. Reverse-engineered from the official web client bundle:
 *
 * - `niveauxListeAll.awp`  → full establishment tree (all niveaux + classes, all groups)
 * - `utilisateurs/professeurs.awp` → full teacher directory
 * - `{C|G|S|P}/{id}/emploidutemps.awp` → timetable of a class / group / room / teacher
 *
 * Note: timetable consultation is subject to server-side rights — the API
 * answers 403 when the account may not consult a given entity.
 */

import { ApiCode, type RawApiResponse } from "./normalize.js";

// ── Types ──────────────────────────────────────────────────────

export interface EstablishmentConsultationClass {
  id: number;
  code?: string;
  label?: string;
  establishmentId: number;
  levelId?: number;
  levelLabel?: string;
  /** Professeurs principaux (nom complet), si fournis. */
  headTeachers?: string[];
}

export interface EstablishmentConsultationGroup {
  id: number;
  code?: string;
  label?: string;
  establishmentId?: number;
}

export interface EstablishmentConsultationLevel {
  id: number;
  code?: string;
  label?: string;
  classes: EstablishmentConsultationClass[];
}

export interface EstablishmentConsultationEstablishment {
  id: number;
  code?: string;
  label?: string;
  levels: EstablishmentConsultationLevel[];
}

export interface EstablishmentListPayload {
  establishments: EstablishmentConsultationEstablishment[];
  groups: EstablishmentConsultationGroup[];
  totalClasses: number;
  totalGroups: number;
}

export interface EstablishmentUser {
  id: number;
  civility?: string;
  lastName: string;
  firstName: string;
  type?: string;
  profile?: string;
  badge?: string;
}

export interface EstablishmentUsersPayload {
  users: EstablishmentUser[];
}

export interface NormalizedEstablishmentListResponse {
  ok: boolean;
  code: number;
  raw: RawApiResponse;
  data?: EstablishmentListPayload;
  message?: string;
}

export interface NormalizedEstablishmentUsersResponse {
  ok: boolean;
  code: number;
  raw: RawApiResponse;
  data?: EstablishmentUsersPayload;
  message?: string;
}

// ── Normalizers ────────────────────────────────────────────────

export function normalizeEstablishmentListResponse(
  raw: RawApiResponse,
): NormalizedEstablishmentListResponse {
  if (raw.code !== ApiCode.OK) {
    return {
      ok: false,
      code: raw.code,
      raw,
      message: raw.message || `Unexpected code ${raw.code}`,
    };
  }

  const source = raw.data;
  const record = source && typeof source === "object" ? source as Record<string, unknown> : {};
  const rawEstablishments = Array.isArray(record.etablissements) ? record.etablissements : [];

  const establishments = rawEstablishments.flatMap((entry) => normalizeEstablishment(entry));
  const groups = (Array.isArray(record.groupes) ? record.groupes : [])
    .flatMap((entry) => normalizeGroup(entry));

  const totalClasses = establishments.reduce(
    (total, establishment) =>
      total + establishment.levels.reduce((sum, level) => sum + level.classes.length, 0),
    0,
  );

  return {
    ok: true,
    code: raw.code,
    raw,
    data: {
      establishments,
      groups,
      totalClasses,
      totalGroups: groups.length,
    },
  };
}

export function normalizeEstablishmentUsersResponse(
  raw: RawApiResponse,
): NormalizedEstablishmentUsersResponse {
  if (raw.code !== ApiCode.OK) {
    return {
      ok: false,
      code: raw.code,
      raw,
      message: raw.message || `Unexpected code ${raw.code}`,
    };
  }

  const source = raw.data;
  const record = source && typeof source === "object" ? source as Record<string, unknown> : {};
  const rawUsers = Array.isArray(record.utilisateurs) ? record.utilisateurs : [];

  const users = rawUsers.flatMap((entry) => normalizeUser(entry));

  return {
    ok: true,
    code: raw.code,
    raw,
    data: { users },
  };
}

// ── Internal helpers ───────────────────────────────────────────

function normalizeEstablishment(entry: unknown): EstablishmentConsultationEstablishment[] {
  const e = entry as Record<string, unknown>;
  if (typeof e.id !== "number") return [];

  const levels = (Array.isArray(e.niveaux) ? e.niveaux : [])
    .flatMap((level) => normalizeLevel(level, e.id as number));

  return [{
    id: e.id as number,
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.libelle === "string"
      ? { label: e.libelle }
      : typeof e.nom === "string"
        ? { label: e.nom }
        : {}),
    levels,
  }];
}

function normalizeLevel(entry: unknown, establishmentId: number): EstablishmentConsultationLevel[] {
  const e = entry as Record<string, unknown>;
  if (typeof e.id !== "number") return [];

  const classes = (Array.isArray(e.classes) ? e.classes : [])
    .flatMap((value) => normalizeClass(value, establishmentId, e.id as number, asString(e.libelle)));

  return [{
    id: e.id as number,
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.libelle === "string" ? { label: e.libelle } : {}),
    classes,
  }];
}

function normalizeClass(
  entry: unknown,
  establishmentId: number,
  levelId: number,
  levelLabel?: string,
): EstablishmentConsultationClass[] {
  const e = entry as Record<string, unknown>;
  // A class carries its real identifier in `id`; `idGroupe` is 0 for classes.
  const id = typeof e.id === "number" && e.id > 0
    ? e.id
    : typeof e.idGroupe === "number" && e.idGroupe > 0
      ? e.idGroupe
      : undefined;
  if (id === undefined) return [];

  const headTeachers = (Array.isArray(e.tabPP) ? e.tabPP : [])
    .flatMap((value) => {
      const pp = value as Record<string, unknown>;
      const nom = asString(pp.nom);
      const prenom = asString(pp.prenom);
      if (!nom && !prenom) return [];
      return [`${prenom ?? ""} ${nom ?? ""}`.trim()];
    });

  return [{
    id,
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.libelle === "string" ? { label: e.libelle } : {}),
    establishmentId,
    levelId,
    ...(levelLabel ? { levelLabel } : {}),
    ...(headTeachers.length > 0 ? { headTeachers } : {}),
  }];
}

function normalizeGroup(entry: unknown): EstablishmentConsultationGroup[] {
  const e = entry as Record<string, unknown>;
  const id = typeof e.id === "number"
    ? e.id
    : typeof e.idGroupe === "number" && e.idGroupe > 0
      ? e.idGroupe
      : undefined;
  if (id === undefined) return [];

  return [{
    id,
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.libelle === "string" ? { label: e.libelle } : {}),
    ...(typeof e.etabId === "number" ? { establishmentId: e.etabId } : {}),
  }];
}

function normalizeUser(entry: unknown): EstablishmentUser[] {
  const e = entry as Record<string, unknown>;
  if (typeof e.id !== "number") return [];

  const lastName = asString(e.nom);
  const firstName = asString(e.prenom);
  if (!lastName && !firstName) return [];

  return [{
    id: e.id,
    ...(asString(e.civilite) ? { civility: asString(e.civilite) } : {}),
    lastName: lastName ?? "",
    firstName: firstName ?? "",
    ...(asString(e.type) ? { type: asString(e.type) } : {}),
    ...(asString(e.profil) ? { profile: asString(e.profil) } : {}),
    ...(asString(e.badge) ? { badge: asString(e.badge) } : {}),
  }];
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}
