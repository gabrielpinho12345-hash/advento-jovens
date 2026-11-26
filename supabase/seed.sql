-- Conteúdo inicial da série Advento (pode ser editado depois pelo painel)
insert into public.lessons (number, title, texts, central_truth, lesson_at, cover, status, pre_opens, pre_closes, pos_released, pos_auto, verses) values
(1, 'Para além de uma data', 'Isaías 9:1–7 · Mateus 4:12–17 · João 3:19–21',
 'Jesus não veio só iluminar uma época da história, mas libertar pessoas das trevas do pecado e estabelecer seu Reino.',
 '2026-11-11 19:30-03', '/img/aula1.jpg', 'published', null, '2026-11-11 19:00-03', true, true,
 '[{"ref":"Isaías 9:2","text":"O povo que andava em trevas viu uma grande luz."},
   {"ref":"Isaías 9:6","text":"Porque um menino nos nasceu, um filho se nos deu."},
   {"ref":"Mateus 4:17","text":"Arrependei-vos, porque é chegado o Reino dos céus."},
   {"ref":"João 8:12","text":"Eu sou a luz do mundo; quem me segue não andará em trevas."}]'),
(2, 'Entre a manjedoura e as tradições', 'Lucas 2:1–20 · Romanos 14:5–6', null,
 '2026-11-18 19:30-03', '/img/aula2.jpg', 'published', null, '2026-11-18 19:00-03', true, true,
 '[{"ref":"Lucas 2:10","text":"Não temais, porque eis aqui vos trago novas de grande alegria, que será para todo o povo."},
   {"ref":"Lucas 2:11","text":"Na cidade de Davi, vos nasceu hoje o Salvador, que é Cristo, o Senhor."}]'),
(3, 'Eis aqui a serva do Senhor', 'Lucas 1:26–56 · Mateus 1:18–25', null,
 '2026-11-25 19:30-03', '/img/aula3.jpg', 'published', null, '2026-11-25 19:00-03', true, true,
 '[{"ref":"Lucas 1:38","text":"Eis aqui a serva do Senhor; cumpra-se em mim segundo a tua palavra."},
   {"ref":"Mateus 1:21","text":"E lhe porás o nome de Jesus, porque ele salvará o seu povo dos seus pecados."}]'),
(4, 'Não havia lugar para Ele', 'Lucas 2:1–20 · João 1:10–12',
 'Conhecer a história do nascimento de Jesus não é o mesmo que recebê-lo pela fé.',
 '2026-12-02 19:30-03', '/img/aula4.jpg', 'published', null, '2026-12-02 19:00-03', false, true,
 '[{"ref":"João 1:11","text":"Veio para o que era seu, e os seus não o receberam."},
   {"ref":"João 1:12","text":"A todos quantos o receberam deu-lhes o poder de serem feitos filhos de Deus."}]'),
(5, 'Um nascimento que mudou tudo', 'Tito 2:11–14 · Gálatas 4:4–7', null,
 '2026-12-09 19:30-03', '/img/aula5.jpg', 'draft', null, '2026-12-09 19:00-03', false, true,
 '[{"ref":"Gálatas 4:4","text":"Vindo a plenitude dos tempos, Deus enviou seu Filho."},
   {"ref":"Tito 2:11","text":"Porque a graça de Deus se há manifestado, trazendo salvação a todos os homens."}]'),
(6, 'Lembra-te do teu Criador', 'Eclesiastes 12:1–14', null,
 '2026-12-16 19:30-03', '/img/aula6.jpg', 'draft', null, '2026-12-16 19:00-03', false, true,
 '[{"ref":"Eclesiastes 12:1","text":"Lembra-te do teu Criador nos dias da tua mocidade."}]');

-- Aula 01
insert into public.questions (lesson_id, kind, position, text, options, correct, explanation)
select l.id, q.kind, q.pos, q.text, q.options::jsonb, q.correct, q.expl from public.lessons l,
(values
 ('pre', 0, 'Isaías profetizou o nascimento de Jesus mais ou menos quantos anos antes?', '["100 anos","300 anos","700 anos","1.500 anos"]', 2, null),
 ('pre', 1, 'Qual império ameaçava Israel na época de Isaías?', '["Romano","Assírio","Egípcio","Grego"]', 1, null),
 ('pre', 2, 'Qual destes títulos aparece em Isaías 9:6?', '["Leão de Judá","Príncipe da Paz","Bom Pastor","Cordeiro de Deus"]', 1, null),
 ('pre', 3, 'Em que região Jesus foi morar, cumprindo Isaías 9?', '["Galileia","Judeia","Samaria","Egito"]', 0, null),
 ('pre', 4, 'O que significa "Post Tenebras Lux"?', '["Depois das trevas, a luz","A luz do mundo","Paz na terra","Deus conosco"]', 0, null),
 ('pos', 0, 'Por que Isaías fala do futuro como se já tivesse acontecido?', '["É um erro de tradução","A promessa é tão certa que é anunciada como fato (pretérito profético)","Ele falava de um rei da época","O livro foi escrito depois de Jesus"]', 1, 'É o pretérito profético: mostra a segurança da promessa de Deus.'),
 ('pos', 1, 'Quais regiões Isaías cita como as primeiras a ver a luz?', '["Judá e Benjamim","Zebulom e Naftali","Efraim e Manassés","Edom e Moabe"]', 1, 'Foram das primeiras áreas atingidas pela Assíria. Jesus foi morar justamente ali (Mt 4:13).'),
 ('pos', 2, 'Qual destes títulos NÃO aparece em Isaías 9:6?', '["Maravilhoso Conselheiro","Pai da Eternidade","Leão de Judá","Príncipe da Paz"]', 2, 'Os quatro títulos são: Maravilhoso Conselheiro, Deus Forte, Pai da Eternidade e Príncipe da Paz.'),
 ('pos', 3, 'Qual foi a primeira mensagem de Jesus em Mateus 4:17?', '["Amai-vos uns aos outros","Arrependei-vos, porque é chegado o Reino dos céus","Eu sou a luz do mundo","Bem-aventurados os pobres de espírito"]', 1, 'A chegada da luz exige uma resposta: arrependimento, não só celebração.'),
 ('pos', 4, 'O que é arrependimento, segundo a aula?', '["Sentir tristeza pelo que fez","Mudar a maneira de pensar e voltar-se para Deus","Pedir desculpas a quem magoou","Ir mais vezes à igreja"]', 1, 'Não é só sentir tristeza: é deixar o caminho do pecado e voltar-se para o Senhor.')
) as q(kind, pos, text, options, correct, expl)
where l.number = 1;

-- Aula 04
insert into public.questions (lesson_id, kind, position, text, options, correct, explanation)
select l.id, q.kind, q.pos, q.text, q.options::jsonb, q.correct, q.expl from public.lessons l,
(values
 ('pre', 0, 'Em que cidade Jesus nasceu?', '["Nazaré","Belém","Jerusalém","Cafarnaum"]', 1, null),
 ('pre', 1, 'Segundo Lucas 2, por que José e Maria foram a Belém?', '["Para fugir de Herodes","Por causa do recenseamento de César Augusto","Para visitar parentes de Maria","Para a festa da Páscoa"]', 1, null),
 ('pre', 2, 'Onde Maria deitou o menino depois do nascimento?', '["Num berço de madeira","Numa manjedoura","No colo de José","Numa cama da hospedaria"]', 1, null),
 ('pre', 3, 'A quem o anjo anunciou o nascimento naquela noite?', '["Aos sacerdotes do templo","Aos pastores no campo","Ao rei Herodes","Aos sábios do Oriente"]', 1, null),
 ('pre', 4, 'Complete João 1:12: "a todos quantos o receberam, deu-lhes o poder de serem feitos..."', '["anjos","filhos de Deus","profetas","reis"]', 1, null),
 ('pos', 0, 'O que João 1:11 diz sobre a chegada de Jesus?', '["Todos o receberam com alegria","Veio para o que era seu, e os seus não o receberam","Ninguém soube do seu nascimento","Só os reis o reconheceram"]', 1, 'João mostra que conhecer a história não é o mesmo que receber Jesus (v. 12).'),
 ('pos', 1, 'Lucas 2:7 diz que os moradores de Belém rejeitaram Jesus de propósito?', '["Sim, expulsaram a família","Não: o texto diz apenas que não havia lugar na hospedaria","Sim, por ordem de Herodes","O texto não fala de hospedaria"]', 1, 'A ideia de receber ou rejeitar Cristo vem de João 1:10–12, não de Lucas 2:7.'),
 ('pos', 2, 'Qual é a verdade central da aula?', '["Conhecer a história de Jesus não é o mesmo que recebê-lo pela fé","Só quem nasceu em Belém pode crer","O Natal é mais importante que a Páscoa","A manjedoura era um sinal de castigo"]', 0, 'Podemos saber tudo sobre o Natal e ainda não ter dado lugar a Cristo.'),
 ('pos', 3, 'Qual foi o sinal que o anjo deu aos pastores?', '["Uma estrela parada sobre a casa","Um menino envolto em panos, deitado numa manjedoura","Um terremoto em Belém","Um coro de anjos no templo"]', 1, 'Lucas 2:12: o sinal era a simplicidade da chegada do Salvador.'),
 ('pos', 4, 'Segundo João 1:12, o que recebe quem crê em Jesus?', '["Riqueza e saúde","O poder de serem feitos filhos de Deus","Um lugar no templo","A cidadania romana"]', 1, 'Receber Jesus pela fé nos faz filhos de Deus.')
) as q(kind, pos, text, options, correct, expl)
where l.number = 4;
