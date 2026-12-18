-- ==============================================================================
-- Selective Undo SQL for Enrichment Scripts (phaseb, wikidata-works, wikidata-people)
-- Generated after full audit of all 6 uploaded files (2026-12-18).
--
-- WHAT THIS SCRIPT DOES:
--   1. Keeps ALL verified valid data from phaseb, wikidata-works, and wikidata-people.
--   2. Deletes ONLY confirmed wrong external_references rows (matched by exact farsi_edition_id + url).
--   3. Resets ONLY confirmed wrong works.written_year / written_year_calendar values to NULL
--      (guarded by exact id + written_year so manual edits are never overwritten).
--   4. Resets ONLY confirmed wrong person_profiles matches/fields to NULL
--      (guarded by exact person_name_norm + role + exact field value).
--
-- SAFETY:
--   - Idempotent: re-running changes 0 rows.
--   - Wrapped in BEGIN; ... COMMIT; (change COMMIT to ROLLBACK for a dry run first).
--   - Note: phaseb.sql contained 0 updates to public.farsi_editions, so no Persian page_count was changed.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- SECTION 1: Delete confirmed wrong public.external_references (phaseb.sql)
-- ------------------------------------------------------------------------------
-- [9c9e22c5] Yukio Mishima | Sotoba Komachi — Kan'ami's original Noh play, not Yukio Mishima's modern Noh play (wikidata-works already added Sotoba_Komachi_(Mishima))
DELETE FROM public.external_references WHERE farsi_edition_id = '26ef3cc3-562d-4075-b2fc-0b9a58f7b951' AND url = 'https://en.wikipedia.org/wiki/Sotoba_Komachi';
-- [a8b833d5] Armelle Patron, Emmanuel Patron | Dear Parents — 1973 Italian film by Enrico Maria Salerno, not Patron play
DELETE FROM public.external_references WHERE farsi_edition_id = '70c4085b-26fd-4cd6-b548-d7c15157505d' AND url = 'https://en.wikipedia.org/wiki/Dear_Parents';
-- [80adc858] Simon Stephens | The Seagull — Chekhov's 1896 play, not Simon Stephens' adaptation
DELETE FROM public.external_references WHERE farsi_edition_id = 'be554700-21d0-4421-a519-1fe1483e25fa' AND url = 'https://en.wikipedia.org/wiki/The_Seagull';
-- [33e6b747] Gabriel Marcel | The Funeral Pyre — American blackened death metal band, not Gabriel Marcel play
DELETE FROM public.external_references WHERE farsi_edition_id = 'e483a1f4-6fb5-44e8-931e-17a03fa02d22' AND url = 'https://en.wikipedia.org/wiki/The_Funeral_Pyre';
-- [05e73ae9] Amir Reza Koohestani | The Fourth Wall — Generic theatrical concept (fourth wall), not Amir Reza Koohestani play
DELETE FROM public.external_references WHERE farsi_edition_id = '430ae8db-aea6-4394-b376-a17c76510eed' AND url = 'https://en.wikipedia.org/wiki/Fourth_wall';
-- [9b35343c] Emily Mann | Scenes from a Marriage — Ingmar Bergman's 1973 TV miniseries, not Emily Mann's stage adaptation
DELETE FROM public.external_references WHERE farsi_edition_id = '617cb8e2-2e36-40d6-a839-08fef89963b4' AND url = 'https://en.wikipedia.org/wiki/Scenes_from_a_Marriage';
-- [e60c8775] Edmond Rostand | Cyrano de Bergerac — Historical person (1619–1655), not Edmond Rostand play
DELETE FROM public.external_references WHERE farsi_edition_id = '6c5c7aa9-070a-49b0-8497-551b63b87248' AND url = 'https://en.wikipedia.org/wiki/Cyrano_de_Bergerac';
-- [1b6fa4dd] William Gibson | The Miracle Worker — Disambiguation page ("List of mass media-related articles")
DELETE FROM public.external_references WHERE farsi_edition_id = 'a0bfa64e-5d5b-4e7c-91d7-a2b2d221666c' AND url = 'https://en.wikipedia.org/wiki/The_Miracle_Worker';
-- [794b9892] Boris Akunin | The Seagull — Chekhov's 1896 play, not Boris Akunin's sequel play
DELETE FROM public.external_references WHERE farsi_edition_id = '32665357-80c4-4f90-8894-bdde1b0a9e57' AND url = 'https://en.wikipedia.org/wiki/The_Seagull';
-- [cf8213be] Rachel Field | The Londonderry Air — Traditional Irish folk tune, not Rachel Field play
DELETE FROM public.external_references WHERE farsi_edition_id = '45e50be2-adb1-41e2-9146-a744d5127d77' AND url = 'https://en.wikipedia.org/wiki/Londonderry_Air';
-- [554daef3] Jean-Claude van Itallie | War — Generic article on armed conflict ("War"), not Jean-Claude van Itallie play
DELETE FROM public.external_references WHERE farsi_edition_id = '11946f85-02e5-49b1-a083-1497f7a85260' AND url = 'https://en.wikipedia.org/wiki/War';
-- [179a141f] Jean-Claude van Itallie | War — Generic article on armed conflict ("War"), not Jean-Claude van Itallie play
DELETE FROM public.external_references WHERE farsi_edition_id = 'eb6b0019-113e-4e82-a84b-d2d1b49a8ad6' AND url = 'https://en.wikipedia.org/wiki/War';
-- [de828d85] Carlo Gozzi | Turandot — Puccini's 1926 opera, not Carlo Gozzi's 1762 play
DELETE FROM public.external_references WHERE farsi_edition_id = '1ec77bbd-7c14-4f3c-8731-89f16b222295' AND url = 'https://en.wikipedia.org/wiki/Turandot';
-- [5a486afb] Bertolt Brecht | Turandot — Puccini's 1926 opera, not Bertolt Brecht's play
DELETE FROM public.external_references WHERE farsi_edition_id = '673ea570-900e-4244-9684-a112a9d2468d' AND url = 'https://en.wikipedia.org/wiki/Turandot';
-- [6ab5010c] Gilbert Cesbron | The Last Act — Roald Dahl's 1966 short story, not Gilbert Cesbron play
DELETE FROM public.external_references WHERE farsi_edition_id = '65898c5c-46c0-4c17-abc8-a80b86384535' AND url = 'https://en.wikipedia.org/wiki/The_Last_Act';
-- [7e28b89c] Ira Levin | Break a Leg — Theatre idiom ("Break a leg"), not Ira Levin play
DELETE FROM public.external_references WHERE farsi_edition_id = '6f86f9e5-bd88-4368-b028-1f208736a04c' AND url = 'https://en.wikipedia.org/wiki/Break_a_leg';
-- [66d2e975] Simon Levy | The Great Gatsby — F. Scott Fitzgerald's 1925 novel, not Simon Levy's stage adaptation
DELETE FROM public.external_references WHERE farsi_edition_id = '7364fd06-0cf7-49ec-b7aa-38d160cd2aff' AND url = 'https://en.wikipedia.org/wiki/The_Great_Gatsby';
-- [e2f85215] Jean-Claude Carrière | The Terrace — 1963 Argentine film, not Jean-Claude Carrière play
DELETE FROM public.external_references WHERE farsi_edition_id = '8a4a2020-3038-4326-a087-ee10d1d4df2a' AND url = 'https://en.wikipedia.org/wiki/The_Terrace';
-- [c03de684] Susan Sontag | The Lady from the Sea — Henrik Ibsen's 1888 play, not Susan Sontag's adaptation
DELETE FROM public.external_references WHERE farsi_edition_id = '13e9f3e1-1a8b-43db-8cb8-1dcd6e43175a' AND url = 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea';
-- [c649d691] Michael Frayn | Drama — Generic literary genre article ("Drama"), not Michael Frayn play
DELETE FROM public.external_references WHERE farsi_edition_id = 'fa34e7d0-a2eb-4772-b512-90c3a14b0d59' AND url = 'https://en.wikipedia.org/wiki/Drama';
-- [1e098f23] Harold Pinter | Monologue — Generic literary device article ("Monologue"), not Harold Pinter play
DELETE FROM public.external_references WHERE farsi_edition_id = 'badce75b-95b9-4145-8e13-4f5b2ffa530d' AND url = 'https://en.wikipedia.org/wiki/Monologue';
DELETE FROM public.external_references WHERE farsi_edition_id = 'a91b8d44-d6a3-4d54-9cb9-02bf86ef89bb' AND url = 'https://en.wikipedia.org/wiki/Monologue';
-- [00dafb1b] David Mamet | School — Generic educational institution article ("School"), not David Mamet play
DELETE FROM public.external_references WHERE farsi_edition_id = '2824e333-39a7-4dd2-9148-64fcd866a67a' AND url = 'https://en.wikipedia.org/wiki/School';
-- [6a7f022f] Jon Fosse | The Guitar Man — 1972 single by Bread, not Jon Fosse play
DELETE FROM public.external_references WHERE farsi_edition_id = '859a1755-aa23-44e1-bbaf-58fb08defb89' AND url = 'https://en.wikipedia.org/wiki/The_Guitar_Man';
-- [fbbcf640] Luigi Pirandello | The Rules of the Game — Jean Renoir's 1939 film, not Luigi Pirandello's 1918 play
DELETE FROM public.external_references WHERE farsi_edition_id = 'ce58cc8b-a417-4490-9ebe-238940d46c67' AND url = 'https://en.wikipedia.org/wiki/The_Rules_of_the_Game';
-- [fdde6b94] Edward Percy | Women at War — 1943 American short film, not Edward Percy play
DELETE FROM public.external_references WHERE farsi_edition_id = '962ff4f3-28bc-42fe-a13b-0f78b52fc716' AND url = 'https://en.wikipedia.org/wiki/Women_at_War';
-- [b8e349cd] Kālidāsa | Shakuntala — Mythological/literary heroine article, not Kālidāsa play (Abhijñānaśākuntalam)
DELETE FROM public.external_references WHERE farsi_edition_id = '9b7fd3d4-11be-46e0-ba5c-2e1ce6fb7ae2' AND url = 'https://en.wikipedia.org/wiki/Shakuntala';
-- [f0c1935a] Euripides | Orestes — Greek mythology figure article, not Euripides play
DELETE FROM public.external_references WHERE farsi_edition_id = '14cc4c03-b2d6-4c31-b124-050c5686e7f9' AND url = 'https://en.wikipedia.org/wiki/Orestes';
-- [b0032f37] Euripides | Alcestis — Greek mythology princess article, not Euripides play
DELETE FROM public.external_references WHERE farsi_edition_id = 'cddaca1e-bc38-4656-b7a7-de7fd74dd6fd' AND url = 'https://en.wikipedia.org/wiki/Alcestis';
-- [a50bef96] Seneca | Oedipus — Greek mythology king article, not Seneca tragedy
DELETE FROM public.external_references WHERE farsi_edition_id = '0ea5f96c-3934-40ec-a343-f7a57cee8cf1' AND url = 'https://en.wikipedia.org/wiki/Oedipus';
-- [08812e73] Seneca | The Trojan Women — Euripides' tragedy, not Seneca's Troades
DELETE FROM public.external_references WHERE farsi_edition_id = '6d8d1731-c5a1-4d26-9500-fb05e4134694' AND url = 'https://en.wikipedia.org/wiki/The_Trojan_Women';
-- [f18b3141] Eugene O'Neill | The Long Voyage Home — John Ford's 1940 film, not Eugene O'Neill play
DELETE FROM public.external_references WHERE farsi_edition_id = '6f250e35-7431-4b62-b779-fa65b669d5cb' AND url = 'https://en.wikipedia.org/wiki/The_Long_Voyage_Home';
-- [5449d5e5] Eugene O'Neill | The Rope — 2022 French TV drama miniseries, not Eugene O'Neill play
DELETE FROM public.external_references WHERE farsi_edition_id = '210de146-c9f7-4ce4-b044-0cb4ce3b5d0d' AND url = 'https://en.wikipedia.org/wiki/The_Rope';
-- [f254cba7] Eugene O'Neill | Before Breakfast — 1919 Harold Lloyd silent film, not Eugene O'Neill play
DELETE FROM public.external_references WHERE farsi_edition_id = '0c5459ae-960a-4ab2-81b4-e8e18babf06a' AND url = 'https://en.wikipedia.org/wiki/Before_Breakfast';
DELETE FROM public.external_references WHERE farsi_edition_id = 'bb2d7c71-9b32-423d-ad78-53800a3ca29c' AND url = 'https://en.wikipedia.org/wiki/Before_Breakfast';
-- [d582d507] Friedrich Dürrenmatt | The Marriage of Mr. Mississippi — 1961 film, not Friedrich Dürrenmatt play
DELETE FROM public.external_references WHERE farsi_edition_id = '60b9d2a8-fbe3-4865-8503-e5c1a2492aaf' AND url = 'https://en.wikipedia.org/wiki/The_Marriage_of_Mr._Mississippi';
-- [72acef64] David Mamet | The Cherry Orchard — Chekhov's 1904 play, not David Mamet adaptation
DELETE FROM public.external_references WHERE farsi_edition_id = 'e880b1b2-6732-47c7-ba96-af98a5441569' AND url = 'https://en.wikipedia.org/wiki/The_Cherry_Orchard';
-- [408ef8e8] Mirza Fatali Akhundov | The Miser — Molière's 17th-century comedy, not Mirza Fatali Akhundov play
DELETE FROM public.external_references WHERE farsi_edition_id = 'f15cd2bd-3c5e-47e1-b877-bf5fca0ab7eb' AND url = 'https://en.wikipedia.org/wiki/The_Miser';
-- [39e01b99] David Mamet | Mr. Happiness — 2017 Italian comedy film, not David Mamet play
DELETE FROM public.external_references WHERE farsi_edition_id = '1ec1ac45-2f83-44cb-b48d-bbc4ea594284' AND url = 'https://en.wikipedia.org/wiki/Mr._Happiness';
-- [b41420b9] Yasmina Reza | Bella Figura — Jiří Kylián's 1995 ballet, not Yasmina Reza play
DELETE FROM public.external_references WHERE farsi_edition_id = '9296086f-be9d-48b3-8ec1-e8129cc4a171' AND url = 'https://en.wikipedia.org/wiki/Bella_Figura';
-- [116253c9] Georg Kaiser | From Morn to Midnight — 1920 German film by Karlheinz Martin, not Georg Kaiser play
DELETE FROM public.external_references WHERE farsi_edition_id = '4f3976f3-2d79-4d54-9732-f526d7504a02' AND url = 'https://en.wikipedia.org/wiki/From_Morn_to_Midnight';
-- [8849a72a] Natalia Ginzburg | I Married You for Fun — 1967 Italian film, not Natalia Ginzburg play
DELETE FROM public.external_references WHERE farsi_edition_id = 'f37b4e8a-af59-4a15-853d-d8af01019d70' AND url = 'https://en.wikipedia.org/wiki/I_Married_You_for_Fun';
-- [615ff3a2] Neil Simon | The Prisoner of Second Avenue — 1975 film, not Neil Simon play
DELETE FROM public.external_references WHERE farsi_edition_id = '3c5f38c2-e59a-4886-99bc-f120756956d2' AND url = 'https://en.wikipedia.org/wiki/The_Prisoner_of_Second_Avenue';
-- [7b8bac2d] Wallace Shawn | The Designated Mourner — 1997 British film, not Wallace Shawn play
DELETE FROM public.external_references WHERE farsi_edition_id = 'f74be310-9138-443d-b1a0-4320d3e30811' AND url = 'https://en.wikipedia.org/wiki/The_Designated_Mourner';
-- [ab68b75d] David Desola | Warehoused — 2015 film, not David Desola play
DELETE FROM public.external_references WHERE farsi_edition_id = '967c426e-fb7d-4e6c-a742-db2fc82c6899' AND url = 'https://en.wikipedia.org/wiki/Warehoused';
-- [f850b311] Thornton Wilder | Love and How to Cure It — 1937 TV film, not Thornton Wilder play
DELETE FROM public.external_references WHERE farsi_edition_id = 'ff37df9a-36c5-48bd-b0c1-f58a991b094d' AND url = 'https://en.wikipedia.org/wiki/Love_and_How_to_Cure_It';

-- [eac92d9f] Aleksei Arbuzov | Tanya — Malformed URL: edition key (M) under /works/ path
DELETE FROM public.external_references WHERE farsi_edition_id = '28e38cba-7d21-4942-91a5-b36695375950' AND url = 'https://openlibrary.org/works/OL14845696M';
-- [0a06ff13] Leonard Cohen | New Skin for the Old Ceremony — 1974 Leonard Cohen music album, not a play
DELETE FROM public.external_references WHERE farsi_edition_id = 'def2e100-f7f1-4e3a-bf46-b51f9965671c' AND url = 'https://openlibrary.org/works/OL3522844W';

-- ------------------------------------------------------------------------------
-- SECTION 2: Reset confirmed wrong works.written_year (wikidata-works.sql)
-- ------------------------------------------------------------------------------
-- [318cd789] Sophocles Electra — matched 2001 Anne Carson English translation (Q106098789)
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '318cd789-a63c-489d-972c-2d8189555b59' AND written_year = 2001 AND written_year_calendar = 'gregorian';
-- [fc99e146] Sofi Oksanen When the Doves Disappeared — matched 2016 English translation of 2012 novel (Q133295970)
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'fc99e146-533d-457c-b718-25543a59cad9' AND written_year = 2016 AND written_year_calendar = 'gregorian';
-- [3de96080] Masakazu Yamazaki Zeami — matched 1969 translation/edition (Q20045173); written 1963
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '3de96080-5f4b-4bcd-972f-be9348d8fdac' AND written_year = 1969 AND written_year_calendar = 'gregorian';
-- [bab73ef6] Bahram Beyzaie Kalat Claimed — 2016/1395 reprint date (Q26791237); written 1982/1361 (keeping original_title and Wikipedia URLs)
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'bab73ef6-5081-48dd-8d5e-bcce98f1c001' AND written_year = 1395 AND written_year_calendar = 'solar';

-- ------------------------------------------------------------------------------
-- SECTION 3: Reset confirmed wrong/reprint works.written_year (phaseb.sql)
-- ------------------------------------------------------------------------------
-- [29fbde98] Sophocles Theban Plays — modern translation date, written c. 442–401 BCE
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '29fbde98-d27d-4e87-8324-aac3cecffe26' AND written_year = 1947 AND written_year_calendar = 'gregorian';
-- [c4f79af4] Sophocles Ajax — early modern edition date, written c. 444 BCE
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'c4f79af4-b7b5-4f66-a7ff-e2de699c7686' AND written_year = 1714 AND written_year_calendar = 'gregorian';
-- [39763d35] Euripides Ion — 19th-century edition date, written c. 414 BCE
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '39763d35-e055-49aa-abac-b951736ecba7' AND written_year = 1820 AND written_year_calendar = 'gregorian';
-- [bb6780b5] Euripides Rhesus — Gilbert Murray translation date, written 5th–4th c. BCE
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'bb6780b5-7730-43ec-96e4-7d2e0816f981' AND written_year = 1913 AND written_year_calendar = 'gregorian';
-- [b8e349cd] Kālidāsa Shakuntala — modern edition date, written c. 4th–5th c. CE
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'b8e349cd-4d87-44f9-acd8-68013b3ed931' AND written_year = 1957 AND written_year_calendar = 'gregorian';
-- [f6f65cde] Middleton & Rowley The Old Law — modern reprint date, written c. 1618
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'f6f65cde-bc3f-4a49-ae1c-6c7355ececc3' AND written_year = 2004 AND written_year_calendar = 'gregorian';
-- [31cea82e] Thomas Middleton The Witch — reprint date, written c. 1613–1616
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '31cea82e-854e-4518-948c-f984f4ae465b' AND written_year = 1939 AND written_year_calendar = 'gregorian';
-- [e2bf943a] Carlo Goldoni The Comic Theatre — English translation date, written 1750
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'e2bf943a-098d-4f3c-a453-29a3f7b709df' AND written_year = 1969 AND written_year_calendar = 'gregorian';
-- [c764c818] Émile Zola Renée — modern reprint date, written 1887
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'c764c818-690d-4917-8ad9-33e2ca419b4b' AND written_year = 2023 AND written_year_calendar = 'gregorian';
-- [0a06ff13] Leonard Cohen New Skin for the Old Ceremony — 1974 music album, not a play
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '0a06ff13-d849-4b38-999d-a869ec6e4ff1' AND written_year = 1975 AND written_year_calendar = 'gregorian';
-- [b00ea077] Susan Glaspell Suppressed Desires — reprint date, written 1915
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'b00ea077-1263-4754-8f2f-aad6d000c471' AND written_year = 2009 AND written_year_calendar = 'gregorian';
-- [ddc9b594] David Mamet The Duck Variations — reprint date, written 1972
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'ddc9b594-a613-4dd6-afaa-0f58bb8e306a' AND written_year = 2008 AND written_year_calendar = 'gregorian';
-- [64756823] David Mamet Squirrels — reprint date, written 1974
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '64756823-8227-45cd-be28-5694a9c64c3e' AND written_year = 2015 AND written_year_calendar = 'gregorian';
-- [659e3805] David Mamet Reunion — reprint date, written 1976
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '659e3805-cc0f-4c6e-b204-b32c632d4a42' AND written_year = 2008 AND written_year_calendar = 'gregorian';
-- [00dafb1b] David Mamet School — reprint/unrelated edition date
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '00dafb1b-5576-4058-b3c4-5650de920044' AND written_year = 2010 AND written_year_calendar = 'gregorian';
-- [d39d6cb5] David Mamet A Sermon — reprint date, written 1981
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'd39d6cb5-8c86-4f03-9b1b-b1f96d607669' AND written_year = 2008 AND written_year_calendar = 'gregorian';
-- [b6ceef47] Sam Shepard Chicago — reprint date, written 1965
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'b6ceef47-d2d9-44f0-a720-af4666c9cece' AND written_year = 2005 AND written_year_calendar = 'gregorian';
-- [f2d23e42] Sam Shepard The Rock Garden — reprint date, written 1964
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'f2d23e42-e480-45e9-9c29-bffeec418de4' AND written_year = 2007 AND written_year_calendar = 'gregorian';
-- [9a379f06] Sam Shepard 4-H Club — reprint date, written 1965
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '9a379f06-06b3-4289-8f1c-adb2a734a964' AND written_year = 2012 AND written_year_calendar = 'gregorian';
-- [babb7690] Sam Shepard Cowboys — reprint date, written 1964
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'babb7690-1b33-4a83-ac43-42b37af7bf73' AND written_year = 2005 AND written_year_calendar = 'gregorian';
-- [4e359b2c] Sam Shepard Savage/Love — reprint date, written 1979
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '4e359b2c-a8d8-494d-993c-ea61f6ec53c8' AND written_year = 2005 AND written_year_calendar = 'gregorian';
-- [796e9b73] Sam Shepard Heartless — reprint date, written 2012
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '796e9b73-ae82-4595-a642-16fbc6448ef1' AND written_year = 2018 AND written_year_calendar = 'gregorian';
-- [54c0058b] Caryl Churchill The After-Dinner Joke — reprint date, broadcast 1978
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '54c0058b-4c81-4bd6-a746-e7625ce19a67' AND written_year = 2015 AND written_year_calendar = 'gregorian';
-- [d1eaf6af] Harold Pinter Silence — reprint date, premiered 1969
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'd1eaf6af-ec08-473f-a6f6-08a109175aea' AND written_year = 2014 AND written_year_calendar = 'gregorian';
-- [725f6c7d] Harold Pinter Night School — reprint date, broadcast 1960
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '725f6c7d-d44e-45b2-b409-188b23226a7e' AND written_year = 2014 AND written_year_calendar = 'gregorian';
-- [3dc27345] Jean Anouilh Eurydice — reprint/translation date, written 1941
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '3dc27345-f374-44f2-aaae-0833d1feb1aa' AND written_year = 1968 AND written_year_calendar = 'gregorian';
-- [2a6e145c] Jean Anouilh The Orchestra — English edition date, written 1962
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '2a6e145c-0b3b-4a1f-918d-686f1f430b2f' AND written_year = 1975 AND written_year_calendar = 'gregorian';
-- [fbbcf640] Luigi Pirandello The Rules of the Game — English translation date, written 1918
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'fbbcf640-920c-4df3-9903-3b7713e938b3' AND written_year = 1959 AND written_year_calendar = 'gregorian';
-- [f4fd971c] Thornton Wilder Such Things Only Happen in Books — reprint date, written 1931
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'f4fd971c-f3cf-4338-a6fb-b55cf0ed7d0e' AND written_year = 2004 AND written_year_calendar = 'gregorian';
-- [64b691a5] Thornton Wilder The Seven Deadly Sins — reprint date, written 1958
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '64b691a5-9e93-4374-9a3a-a6d2f96a1cba' AND written_year = 2012 AND written_year_calendar = 'gregorian';
-- [d89824fe] Thornton Wilder The Long Christmas Dinner — reprint date, written 1931
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'd89824fe-44d5-4015-bb88-a49de71bdc3e' AND written_year = 1933 AND written_year_calendar = 'gregorian';
-- [2d9c368a] André Gide & Jean-Louis Barrault The Trial — English edition date, adapted 1947
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '2d9c368a-5110-44ba-b2e5-c53dcfc3aa8d' AND written_year = 1963 AND written_year_calendar = 'gregorian';
-- [c7a48c21] Joop Admiraal You Are My Mother — reprint/translation date, premiered 1981
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'c7a48c21-93b1-48d9-9671-c5eda421fbc9' AND written_year = 1995 AND written_year_calendar = 'gregorian';
-- [a2d17e16] Marcel Pagnol Angèle — reprint date, 1934
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'a2d17e16-096f-42e6-af17-013d43259f23' AND written_year = 1976 AND written_year_calendar = 'gregorian';
-- [116253c9] Georg Kaiser From Morn to Midnight — English edition date, written 1912
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '116253c9-24de-49d4-bc1b-d85dcb5f58bb' AND written_year = 1922 AND written_year_calendar = 'gregorian';
-- [ed39e69d] Nelson Rodrigues The Wedding Dress — English translation date, premiered 1943
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'ed39e69d-4a94-4ffc-99fe-83d1a202151a' AND written_year = 1980 AND written_year_calendar = 'gregorian';
-- [7879a916] Ödön von Horváth Faith, Hope and Charity — English edition date, written 1932
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '7879a916-a17c-4653-945e-3c7477a8585f' AND written_year = 1989 AND written_year_calendar = 'gregorian';
-- [aecfe9dd] Gertrude Stein Please Do Not Suffer — reprint date (Stein died 1946)
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'aecfe9dd-5e3a-4ff8-8a78-50c02653d0e5' AND written_year = 2004 AND written_year_calendar = 'gregorian';
-- [2dd71bd9] María Irene Fornés The Danube — reprint date, premiered 1982
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '2dd71bd9-8f99-4268-9d9e-9bca35ed7e18' AND written_year = 2007 AND written_year_calendar = 'gregorian';
-- [3116c1ed] María Irene Fornés Dr. Kheal — reprint date, premiered 1968
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '3116c1ed-4ed1-47c4-8735-e4d49029469d' AND written_year = 2007 AND written_year_calendar = 'gregorian';
-- [8ae89b8e] Samuel Beckett Embers — reprint date, broadcast 1959 (Wikidata: 1957)
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '8ae89b8e-d1fe-4dca-a683-89a0dba76814' AND written_year = 1970 AND written_year_calendar = 'gregorian';
-- [e1d58365] Aimé Césaire A Tempest — English translation date, written 1969
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'e1d58365-c995-45e9-b89f-ca17f4e270b4' AND written_year = 2002 AND written_year_calendar = 'gregorian';
-- [6dd99a3b] Joseph Chaikin & Sam Shepard When the World Was Green — reprint date, premiered 1996
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '6dd99a3b-0185-44ce-b656-94852528717a' AND written_year = 2007 AND written_year_calendar = 'gregorian';
-- [058b9224] Frank McGuinness Baglady — reprint date, premiered 1985
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '058b9224-3b94-4ac6-b534-144146816e67' AND written_year = 2013 AND written_year_calendar = 'gregorian';
-- [07f0b899] Terence Rattigan Flare Path — reprint date, premiered 1942
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '07f0b899-f973-4ee3-81cd-52d2912cc7d5' AND written_year = 2013 AND written_year_calendar = 'gregorian';
-- [1fdce666] Carlos Fuentes Orchids in the Moonlight — reprint date, premiered 1982
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '1fdce666-88e6-4766-9669-24b6d6b12819' AND written_year = 2017 AND written_year_calendar = 'gregorian';
-- [a54fa702] Jean-Claude Carrière The Little Black Book — English edition date, premiered 1967
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'a54fa702-ce15-4e6d-9ca3-5638fa6cfcbd' AND written_year = 2017 AND written_year_calendar = 'gregorian';
-- [22a23150] Jon Fosse Dead Dogs — reprint/translation date, premiered 2004
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '22a23150-b322-4512-b921-9d9bce054401' AND written_year = 2014 AND written_year_calendar = 'gregorian';
-- [eac92d9f] Aleksei Arbuzov Tanya — English edition date, written 1939
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'eac92d9f-4250-4ee9-bc9a-9c57b7c8cfa2' AND written_year = 1967 AND written_year_calendar = 'gregorian';
-- [77fdba2b] Tadeusz Różewicz The Trap — edition date, written 1982
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '77fdba2b-eab1-4845-a61f-06ec78356945' AND written_year = 1984 AND written_year_calendar = 'gregorian';
-- [1ce52708] Matei Vișniec The Body of a Woman as a Battlefield — English edition date, written 1996
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '1ce52708-f113-433a-90a6-935804065e20' AND written_year = 2017 AND written_year_calendar = 'gregorian';
-- [9b35343c] Emily Mann Scenes from a Marriage — edition date, premiered 2008
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '9b35343c-4abe-4f86-ae59-668c0cce86e0' AND written_year = 2017 AND written_year_calendar = 'gregorian';
-- [886de3b3] Alan Bennett A Lady of Letters — print date, broadcast 1988
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '886de3b3-a711-4dcd-8553-19b27287813d' AND written_year = 1994 AND written_year_calendar = 'gregorian';
-- [d9214c04] Don Nigro Seascape with Sharks and Dancer — print date, premiered 1974
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = 'd9214c04-787d-484f-9905-3f6bea079999' AND written_year = 1985 AND written_year_calendar = 'gregorian';
-- [5527e064] Sławomir Mrożek Tango — English edition date, written 1964
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '5527e064-6e9e-4efd-ae9e-8419ab64c232' AND written_year = 1968 AND written_year_calendar = 'gregorian';
-- [960c8597] Margaret Edson Wit — print date, premiered 1995
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '960c8597-918e-4895-a0d4-1d3f141a037f' AND written_year = 1999 AND written_year_calendar = 'gregorian';
-- [151b2885] Ayad Akhtar The Invisible Hand — print date, premiered 2012
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '151b2885-fd18-423e-be1c-ee9fa716edce' AND written_year = 2015 AND written_year_calendar = 'gregorian';
-- [7e28b89c] Ira Levin Break a Leg — print date, premiered 1979
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '7e28b89c-06bb-43df-ade0-ee5f2846bc49' AND written_year = 1981 AND written_year_calendar = 'gregorian';
-- [04719be5] Ira Levin Cantorial — print date, premiered 1982
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '04719be5-66ad-42ca-9665-9e40a39296c5' AND written_year = 1990 AND written_year_calendar = 'gregorian';
-- [6db7c65f] Friedrich Dürrenmatt Traps — English edition date, written 1956
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '6db7c65f-a4a6-4f1d-87a2-fb6a3d7d885e' AND written_year = 1960 AND written_year_calendar = 'gregorian';
-- [407caa00] Jon Fosse I Am the Wind — English translation date, premiered 2007
UPDATE public.works SET written_year = NULL, written_year_calendar = NULL WHERE id = '407caa00-40ed-448c-b2fc-8b3ebfb6059a' AND written_year = 2011 AND written_year_calendar = 'gregorian';

-- ------------------------------------------------------------------------------
-- SECTION 4: Reset confirmed wrong person_profiles matches/fields (wikidata-people.sql)
-- (Sets ONLY the exact values written by wikidata-people.sql back to NULL.)
-- ------------------------------------------------------------------------------
-- [پتر وایس | playwright | Q1385015] Matched Q1385015 (1984 German actor Peter Weiss) instead of playwright Peter Weiss (1916–1982)
UPDATE public.person_profiles
SET
  birth_year = CASE WHEN birth_year = '1984' THEN NULL ELSE birth_year END,
  nationality = CASE WHEN nationality = 'آلمان' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Peter Weiss' THEN NULL ELSE latin_name END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('پتر وایس') AND role = 'playwright';

-- [پیتر وایس | playwright | Q1385015] Matched Q1385015 (1984 German actor Peter Weiss) instead of playwright Peter Weiss (1916–1982)
UPDATE public.person_profiles
SET
  birth_year = CASE WHEN birth_year = '1984' THEN NULL ELSE birth_year END,
  nationality = CASE WHEN nationality = 'آلمان' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Peter Weiss' THEN NULL ELSE latin_name END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('پیتر وایس') AND role = 'playwright';

-- [ریچارد فورد | playwright | Q1500208] Matched Q1500208 (1796–1858 English travel writer) instead of American novelist/playwright Richard Ford (b. 1944, American Tropical)
UPDATE public.person_profiles
SET
  birth_year = CASE WHEN birth_year = '1796' THEN NULL ELSE birth_year END,
  death_year = CASE WHEN death_year = '1858' THEN NULL ELSE death_year END,
  nationality = CASE WHEN nationality = 'پادشاهی متحد بریتانیای کبیر و ایرلند' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Richard Ford' THEN NULL ELSE latin_name END,
  wikipedia_url = CASE WHEN wikipedia_url = 'https://en.wikipedia.org/wiki/Richard_Ford_(English_writer)' THEN NULL ELSE wikipedia_url END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('ریچارد فورد') AND role = 'playwright';

-- [جان نیکلسن | playwright | Q112673124] Matched Q112673124 (1940–2021 British bookseller) instead of Peepolykus playwright John Nicholson
UPDATE public.person_profiles
SET
  birth_year = CASE WHEN birth_year = '1940' THEN NULL ELSE birth_year END,
  death_year = CASE WHEN death_year = '2021' THEN NULL ELSE death_year END,
  nationality = CASE WHEN nationality = 'بریتانیا' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'John Nicholson' THEN NULL ELSE latin_name END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('جان نیکلسن') AND role = 'playwright';

-- [آلن بیتس | playwright | Q309160] Matched Q309160 (British actor Alan Bates, no play "Much Unspoken")
UPDATE public.person_profiles
SET
  bio = CASE WHEN bio = 'آلن آرتور بیتس هنرپیشه اهل بریتانیا بود. وی بین سال‌های ۱۹۵۶ تا ۲۰۰۳ میلادی فعالیت می‌کرد.' THEN NULL ELSE bio END,
  birth_year = CASE WHEN birth_year = '1934' THEN NULL ELSE birth_year END,
  death_year = CASE WHEN death_year = '2003' THEN NULL ELSE death_year END,
  nationality = CASE WHEN nationality = 'بریتانیا' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Alan Bates' THEN NULL ELSE latin_name END,
  wikipedia_url = CASE WHEN wikipedia_url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%86_%D8%A8%DB%8C%D8%AA%D8%B3' THEN NULL ELSE wikipedia_url END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('آلن بیتس') AND role = 'playwright';

-- [رضا بهرامی | translator | Q7319729] Matched Q7319729 (documentary filmmaker رضا بهرامی‌نژاد b. 1357) instead of theatre translator رضا بهرامی (b. 1367)
UPDATE public.person_profiles
SET
  bio = CASE WHEN bio = 'رضا بهرامی‌نژاد (۱۳۵۷) کارگردان و مستندساز ایرانی و دانش‌آموختهٔ رشتهٔ گرافیک از دانشگاه تربیت معلم است.' THEN NULL ELSE bio END,
  birth_year = CASE WHEN birth_year = '۱۳۵۷' THEN NULL ELSE birth_year END,
  nationality = CASE WHEN nationality = 'ایران' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Reza Bahrami (Artist)' THEN NULL ELSE latin_name END,
  wikipedia_url = CASE WHEN wikipedia_url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%D8%A8%D9%87%D8%B1%D8%A7%D9%85%DB%8C%E2%80%8C%D9%86%DA%98%D8%A7%D8%AF' THEN NULL ELSE wikipedia_url END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('رضا بهرامی') AND role = 'translator';

-- [پیام یزدانی | playwright | Q136186187] Matched Q136186187 (1994 German actor Payam Yazdani) instead of Iranian playwright پیام یزدانی / یزدانجو
UPDATE public.person_profiles
SET
  birth_year = CASE WHEN birth_year = '1994' THEN NULL ELSE birth_year END,
  nationality = CASE WHEN nationality = 'آلمان' THEN NULL ELSE nationality END,
  latin_name = CASE WHEN latin_name = 'Payam Yazdani' THEN NULL ELSE latin_name END,
  updated_at = now()
WHERE person_name_norm = public.normalize_farsi_text('پیام یزدانی') AND role = 'playwright';

-- [لئونه امانوئل بردره | playwright | Q3229755] Q3229755 death_year 1801 is before birth_year 1819 (died after 1874); keeping birth_year/latin_name/wikipedia_url
UPDATE public.person_profiles SET death_year = NULL, updated_at = now() WHERE person_name_norm = public.normalize_farsi_text('لئونه امانوئل بردره') AND role = 'playwright' AND death_year = '1801';
-- [لئونه امانوئل بارداره | playwright | Q3229755] Q3229755 death_year 1801 is before birth_year 1819 (died after 1874); keeping birth_year/latin_name/wikipedia_url
UPDATE public.person_profiles SET death_year = NULL, updated_at = now() WHERE person_name_norm = public.normalize_farsi_text('لئونه امانوئل بارداره') AND role = 'playwright' AND death_year = '1801';

-- Optional cleanup: delete any of those 7 wrong-match person_profiles rows ONLY if all enriched fields are now NULL.
-- Uncomment if you want empty placeholder rows removed entirely:
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('پتر وایس') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('پیتر وایس') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('ریچارد فورد') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('جان نیکلسن') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('آلن بیتس') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('رضا بهرامی') AND role = 'translator' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;
-- DELETE FROM public.person_profiles WHERE person_name_norm = public.normalize_farsi_text('پیام یزدانی') AND role = 'playwright' AND bio IS NULL AND birth_year IS NULL AND death_year IS NULL AND nationality IS NULL AND latin_name IS NULL AND wikipedia_url IS NULL AND website_url IS NULL;

COMMIT;
