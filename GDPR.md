# GDPR and data-protection review

**Status:** Engineering review / action list — not a legal opinion  
**Reviewed:** 2026-12-16  
**Repository:** `jsilvanus/crowd-source-voice`

This document records data-protection risks and implementation gaps observed in the repository. It is intended to guide engineering and the project owner's legal review; it is **not** a GDPR compliance certification, privacy notice, DPIA, or substitute for advice from the controller's data-protection officer or legal counsel.

## 1. Intended project scenario

The recommendations below assume the planned use is:

- a research-oriented Finnish-language speech and singing corpus;
- hymn lyrics and recordings of people singing those lyrics;
- a dataset that may be downloadable by the public;
- possible downstream research and AI model development using the released material.

This is a materially higher-risk scenario than a private recording exercise. Public release makes effective withdrawal, access control, and downstream deletion difficult or sometimes impossible. The project should not promise that a contributor can recall copies already downloaded by third parties.

**Do not enable public export of a corpus containing personal data until the controller has approved the legal basis, notices, release conditions, retention model, and rights/licensing arrangements.**

## 2. What the current code appears to do

The following observations are based on the code and documentation reviewed on the repository's default branch. Re-check the current implementation before relying on them.

| Area | Observed implementation | Data-protection implication |
|---|---|---|
| Registration | Email and password; a single `terms_accepted_at` timestamp | Does not demonstrate which notice/version or separate purposes a person accepted |
| Recording consent | A single `recording_consent_at` timestamp; a consent gate with broad statements | Does not record granular purposes, notice version, or the exact consent text |
| Recording | Audio is stored and linked to a user account through `recordings.user_id` | Voice recordings are personal data where a person is identifiable |
| Speaker identity | Export creates a stable speaker ID using a salted hash of the contributor email | This is pseudonymisation, not anonymisation |
| Export | Export endpoints expose validated recordings and prompt text; an export token can provide read access | Public or unattended distribution can make copies difficult to retrieve |
| Deletion | Account deletion and an anonymisation path are documented | Anonymisation must be verified across audio, database rows, backups, logs, exports and derived datasets |
| Legal pages | Functionality documentation describes the Privacy and Terms pages as placeholder legal text; the UI obtains their content from translation strings | The deployed notices must be completed and validated before collecting real participant data |

Relevant implementation locations:

- `server/db/migrate.js` — users, consent timestamps, recordings and validations schema.
- `server/routes/auth.js` — registration and terms acceptance.
- `client/src/pages/Record.jsx` and `client/src/i18n/fi.js` — recording consent flow and Finnish consent wording.
- `server/routes/recording.js` — audio upload, association with a user, and deletion of an individual recording.
- `server/routes/export.js` — export and audio-serving paths.
- `server/utils/speakerId.js` — stable speaker identifier.
- `server/routes/user.js` — account, export, anonymisation and consent operations (verify exact current behaviour).
- `client/src/pages/PrivacyPolicy.jsx`, `client/src/pages/TermsOfService.jsx`, and `client/src/i18n/en.js` / `fi.js` — legal notice presentation and content.

The README's claim that the application is “GDPR compliant” should be treated as unsubstantiated until the issues in this document have been assessed and resolved. Feature support for export and deletion is useful, but does not by itself establish GDPR compliance.

## 3. Main GDPR concerns

### 3.1 Identify the controller, processors and purposes

Before launch, document:

- the legal entity or entities determining the purposes and means of processing (controller or joint controllers);
- whether a parish, the Evangelical Lutheran Church of Finland, a university, a research group, or another organisation is the controller;
- each processor and subprocessor (hosting, object storage, email, analytics, monitoring, transcription, model-training services, backup providers);
- the processing purposes, data categories, recipients, retention periods and international transfers.

If a vendor processes personal data on the controller's behalf, assess the need for an Article 28 processor agreement. If organisations jointly determine purposes and means, assess Article 26 joint-controller arrangements. Do not assume that describing the project as “research” settles these roles.

Maintain the Article 30 record of processing activities where required.

### 3.2 Choose and document a lawful basis for each purpose

Do not treat one checkbox as a universal lawful basis for every activity. Assess and document an Article 6 basis separately for at least:

1. account administration and security;
2. collecting and storing recordings;
3. quality review and validation;
4. research analysis;
5. creating and retaining a research dataset;
6. making recordings and metadata publicly downloadable;
7. downstream AI model training and distribution.

Consent under Article 6(1)(a) may be appropriate for optional recording and public release, but it must be freely given, specific, informed, unambiguous and demonstrable. It must be possible to refuse without losing access to unrelated services. Withdrawal must be as easy as giving consent and must not affect processing lawfully carried out before withdrawal.

If another lawful basis is proposed (for example, public task or legitimate interests), the controller must establish that it actually applies to that controller and purpose, document the assessment, and provide the relevant information and rights. A research purpose is not itself a lawful basis.

**Public release is a separate, consequential purpose.** Do not hide it inside a general “I agree to the terms” or recording-consent control.

### 3.3 Voice recordings are personal data; pseudonymous IDs are still personal data

A voice recording is personal data when the speaker is identified or identifiable, including by voice, context, account linkage, or other reasonably available information.

The current speaker ID is derived from the contributor's email using a salt. A stable hash that permits records to be linked to the same contributor is pseudonymous data under GDPR, not anonymous data. The controller retains or may retain the means to associate it with an account, and a stable voice may itself enable recognition.

The special-category biometric-data rules in Article 9 do **not** automatically apply to every voice recording. They become relevant where specific technical processing of voice characteristics is used for the purpose of uniquely identifying a natural person. Singing or speech may also incidentally reveal sensitive information; avoid inferring or labelling religion, health, ethnicity, political views or other sensitive traits from recordings unless a valid Article 9 condition and safeguards have been established.

Recommended terminology in the UI and documentation:

- “account-linked recording”;
- “pseudonymised recording”;
- “publicly released recording”.

Use “anonymous” only after a documented assessment shows that identification is not reasonably likely, taking account of singling out, linkability, available auxiliary data and the means reasonably likely to be used.

### 3.4 Public downloadable audio creates a difficult withdrawal and erasure problem

The current consent wording says recordings may be shared publicly and that a recording cannot be withdrawn once anonymised or included in released datasets. This should not be treated as a blanket waiver of GDPR rights.

If processing is based on consent, withdrawal must stop future consent-based processing. The controller must assess erasure requests under Article 17 and any applicable exceptions; research safeguards under Article 89 do not create a general exemption from data-subject rights.

Once a file has been downloaded, copied, mirrored, or used to train a third-party model, the controller may be unable to retrieve every copy or reverse model training. This limitation must be explained **before** the participant chooses public release, in plain language. It does not remove the controller's obligations for copies and systems it controls.

Recommended release model:

- keep identifiable source recordings in a controlled research store;
- make public release a separate, optional opt-in;
- provide a clear warning that recipients may retain copies and that complete recall cannot be guaranteed;
- publish only the minimum metadata needed;
- maintain a release register (dataset version, files, release date, recipients/locations where known, licence and consent version);
- define a process for removing material from future releases and controlled repositories when required;
- do not claim that deleting the account deletes copies already downloaded by third parties.

Consider whether a controlled-access research dataset is a more proportionate first release than unrestricted public audio.

### 3.5 Consent evidence is too coarse

A timestamp alone does not establish what a participant was told or what they agreed to. The current schema has `terms_accepted_at` and `recording_consent_at`, but no evident versioned record of the specific notice and purpose choices.

Record, at minimum:

- participant/account reference;
- consent action and timestamp;
- exact consent/notice version and language;
- separately selected purposes (recording, research use, public audio release, AI training, onward sharing);
- the controller identity shown at the time;
- withdrawal timestamp and affected purposes;
- where relevant, the dataset release/version to which the recording was contributed.

Keep an immutable, access-controlled audit record of consent changes. Do not overwrite old consent evidence when a person changes their choices.

A new purpose or materially changed release condition should trigger a fresh choice before further processing for that purpose.

### 3.6 Privacy information is incomplete until verified

The privacy notice should cover the information required by Articles 13/14, as applicable:

- controller and DPO/contact details;
- purposes and lawful bases, including legitimate-interest explanation where relevant;
- categories of personal data;
- recipients and recipient categories;
- international transfers and safeguards;
- retention periods or criteria;
- data-subject rights and how to exercise them;
- right to complain to the Finnish Data Protection Ombudsman;
- whether providing data is required and consequences of not providing it;
- automated decision-making/profiling information if applicable;
- public release, onward copying and limits of withdrawal in understandable language.

The notice must accurately describe actual deployment, not just intended architecture. Keep Finnish and English versions aligned. Do not publish placeholder values such as `[DATE]`, generic contact details, or promises that the system does not technically fulfil.

### 3.7 Data minimisation and retention

Define a retention schedule for:

- account details;
- original audio and normalised audio;
- recordings rejected by quality review;
- accepted recordings;
- prompt and corpus source files;
- validation records;
- consent and withdrawal evidence;
- security and application logs;
- backups and disaster-recovery copies;
- released datasets and release manifests.

Set retention periods or objective criteria, and implement deletion/expiry jobs where appropriate. Avoid keeping failed, duplicate, or unnecessary recordings indefinitely.

Do not collect date of birth, address, precise location, or other data unless necessary for a documented purpose. Avoid recording children in the pilot; if minors are later included, carry out a separate legal and safeguarding assessment, including age-appropriate information and who may lawfully authorise participation.

### 3.8 Security and access control

Audio can be highly identifying. Apply security proportionate to the risk:

- private object storage; no public bucket or guessable file URLs;
- short-lived, scoped download links or authenticated streaming;
- least-privilege access for admins, validators, researchers and export credentials;
- separate production and development data;
- encryption in transit and at rest, including backups where supported;
- secrets management and rotation for JWT keys, export tokens and speaker-ID salts;
- audit logs for privileged access, exports, deletions and consent changes;
- rate limits and monitoring for bulk downloads;
- documented incident response and Article 33/34 breach assessment;
- tested backup restoration and deletion propagation;
- no audio or personal data in ordinary application logs or error reports.

A long-lived export token is effectively a dataset access credential. Store it securely, scope it to a corpus and purpose where possible, rotate it, and monitor its use. Consider expiring download URLs and access approval rather than a permanent general-purpose token.

### 3.9 International transfers and downstream recipients

Before using cloud storage, analytics, transcription, model-training or distribution services, establish where data is processed and who can access it. Assess Chapter V transfer requirements for transfers outside the EEA, including onward transfers and remote support access. Record applicable adequacy decisions or safeguards and any required transfer impact assessment.

A public dataset licence is not a GDPR lawful basis. Copyright permission to distribute hymn lyrics or music also does not grant permission to disclose participants' personal data. Conversely, participant consent does not grant copyright permission in the underlying hymn.

### 3.10 Research safeguards and DPIA

Research use can be relevant to GDPR safeguards and certain derogations under Article 89 and national law, but it is not a blanket exemption. The controller must establish the actual research context and applicable Finnish legal provisions.

A Data Protection Impact Assessment (DPIA) under Article 35 should be screened before launch. A formal DPIA is required if the planned processing is likely to result in a high risk to individuals. The combination of identifiable voice recordings, systematic collection, public dissemination, possible children, sensitive inferences and AI reuse warrants a documented DPIA screening and may well justify a full DPIA. Consult the DPO.

## 4. Recommended consent design

Use separate, unticked choices. Do not bundle all purposes into one required checkbox.

Suggested purpose separation (wording must be legally reviewed and adapted to the chosen lawful basis):

1. **Account and service terms** — acceptance of terms necessary to create an account. Keep this distinct from optional research permissions.
2. **Recording and research use** — permission to record and use the audio for the specifically described research purposes.
3. **Public audio release** — separate optional choice allowing the recording and specified metadata to be downloaded by anyone under a stated dataset licence. Explain the practical limits of recall.
4. **AI training and model development** — describe whether this includes speech recognition, speech synthesis, singing/music models, commercial research, and onward model distribution. Do not use vague wording such as “AI purposes”.
5. **Future contact** — optional permission if the project intends to contact contributors for further studies.

Do not assume that consent is the right lawful basis for every processing operation. The controller should decide and document this before implementing the controls.

## 5. Engineering changes recommended

Prioritise the following before a public research release.

### P0 — Blockers before collecting/releasing real data

- [ ] Remove or qualify the README claim “GDPR compliant” until a documented compliance review supports it.
- [ ] Identify the controller, DPO/contact, processors and hosting/data locations.
- [ ] Replace placeholder Privacy Policy and Terms content with reviewed, deployment-specific documents.
- [ ] Decide and document the lawful basis for each purpose, especially public release and AI training.
- [ ] Separate recording/research consent from public-release consent and other optional purposes.
- [ ] Do not make a corpus publicly exportable unless rights, consent and release status permit it.
- [ ] Document a DPIA screening; complete a DPIA if Article 35 criteria are met.
- [ ] Do not include children in the initial pilot without a separate assessment and safeguards.

### P1 — Consent, identity and lifecycle

- [ ] Add versioned, purpose-specific consent records (not just one timestamp).
- [ ] Store consent language/version and the participant's selected choices.
- [ ] Record withdrawal and enforce it for future processing and future exports.
- [ ] Label stable speaker IDs as pseudonymous; never describe them as anonymous by default.
- [ ] Review the speaker-ID salt requirement, entropy, storage and rotation policy. A missing or weak salt undermines the intended protection.
- [ ] Define how deletion/anonymisation affects original audio, normalised files, database rows, logs, backups and future exports.
- [ ] Add a release manifest and a process for correcting/removing records from future releases.
- [ ] Define retention periods and automate expiry where feasible.

### P2 — Operational controls

- [ ] Scope and rotate export credentials; log and alert on bulk export.
- [ ] Verify private storage, access control, encryption and backup deletion behaviour in the deployed environment.
- [ ] Maintain processor agreements, subprocessor list and international-transfer documentation.
- [ ] Add documented data-subject request and breach-response procedures.
- [ ] Test account export, correction, withdrawal, deletion and anonymisation end-to-end.
- [ ] Review whether validators need access to raw audio and whether they should be able to download it.
- [ ] Ensure test fixtures, logs and development environments do not contain real participant recordings.

## 6. Hymn corpus: copyright and GDPR are separate permission layers

For a Virsikirja-based corpus, the project needs both:

1. **Copyright/licensing clearance** for the lyrics, translations, musical compositions, arrangements and any source material reproduced in prompts or distributed with recordings.
2. **Data-protection compliance** for the singers' voices, account data, identifiers, consent evidence and any personal data in metadata.

Neither permission substitutes for the other. A participant cannot license the hymn copyright on behalf of its rights holder. A hymn copyright licence does not authorise publishing identifiable participant recordings.

For a public downloadable dataset, record the rights status and participant-release status per item. The export should fail closed if either status is missing or does not permit the proposed distribution.

## 7. Legal references

Primary sources to check against the law in force at deployment:

- [GDPR — Regulation (EU) 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), especially Articles 4, 5, 6, 9, 12–14, 17, 20, 25, 28, 30, 32–35, 44–49 and 89.
- [Finnish Data Protection Act 1050/2018](https://www.finlex.fi/fi/laki/ajantasa/2018/20181050).
- [Office of the Data Protection Ombudsman (Finland)](https://tietosuoja.fi/en/home).
- [EDPB Guidelines 05/2020 on consent](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-052020-consent-under-regulation-2016679_en).
- [EDPB Guidelines 4/2019 on Article 25, Data Protection by Design and by Default](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-42019-article-25-data-protection-design-and_en).
- [EDPB Guidelines 4/2022 on calculation of administrative fines](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-042022-calculation-administrative-fines-under_en) (not a substantive compliance guide; included only as a pointer to EDPB material).

Check current guidance and applicable Finnish law with the controller's DPO/legal counsel. This document intentionally avoids asserting that a particular lawful basis, research derogation or exemption applies to this project.

## 8. Go-live decision

For the proposed public Finnish speech-and-singing research corpus, the recommended decision is:

**No unrestricted public audio release until all P0 items are closed and the controller has approved the DPIA screening, privacy notice, lawful bases, consent/release design, security controls and copyright clearance.**

A small pilot can proceed only after the controller has established an appropriate lawful basis and participant information for that pilot, secured the necessary rights to the source material, and implemented suitable access and retention controls. A controlled-access pilot is preferable to public release while these questions are unresolved.
