-- Aula 02 · Para além de uma data (25/11/2026): pré (3, fechado) + pós (5, liberado) + versículos
begin;

update public.lessons set
  number = 2,
  title = 'Para além de uma data',
  texts = 'Isaías 9:1–7 · Mateus 4:12–17 · João 3:19–21',
  central_truth = 'Jesus não veio simplesmente iluminar uma época da história, mas libertar pessoas das trevas do pecado e estabelecer seu Reino.',
  lesson_at = '2026-11-25 19:30-03',
  cover = '/img/aula1.jpg',
  status = 'published',
  pre_opens = null,
  pre_closes = '2026-11-25 19:00-03',
  pos_released = true,
  pos_auto = true,
  bonus = 1,
  verses = '[
    {"ref":"Isaías 9:2","text":"O povo que andava em trevas viu uma grande luz, e sobre os que habitavam na região da sombra da morte resplandeceu a luz."},
    {"ref":"Isaías 9:6","text":"Porque um menino nos nasceu, um filho se nos deu; e o principado está sobre os seus ombros."},
    {"ref":"Mateus 4:17","text":"Arrependei-vos, porque é chegado o Reino dos céus."},
    {"ref":"João 8:12","text":"Eu sou a luz do mundo; quem me segue não andará em trevas, mas terá a luz da vida."},
    {"ref":"João 14:27","text":"Deixo-vos a paz, a minha paz vos dou; não vo-la dou como o mundo a dá."}
  ]'::jsonb
where id = 1;

delete from public.questions where lesson_id = 1;

insert into public.questions (lesson_id, kind, position, text, options, correct, explanation) values
-- PRÉ-AULA (3) · fica fechado, a aula já aconteceu
(1, 'pre', 0, 'Mais ou menos quantos anos antes de Jesus o profeta Isaías viveu?', '["100 anos","300 anos","700 anos","1.500 anos"]', 2, null),
(1, 'pre', 1, 'Em quem o rei Acaz buscou proteção, em vez de confiar no Senhor?', '["No Egito","Na Assíria","Na Babilônia","Em Roma"]', 1, null),
(1, 'pre', 2, 'O que significa a expressão "Post Tenebras Lux"?', '["Depois das trevas, a luz","A luz do mundo","Paz na terra","Deus conosco"]', 0, null),
-- PÓS-AULA (5)
(1, 'pos', 0, 'Isaías diz que o povo "viu uma grande luz", mas Jesus ainda não tinha nascido. Por quê?', '["Foi um erro de tradução","É o pretérito profético: a promessa é tão certa que é anunciada como fato","Ele falava de um rei da época dele","O livro foi escrito depois de Jesus"]', 1, 'O profeta fala do futuro como se já tivesse acontecido, mostrando a segurança da promessa de Deus.'),
(1, 'pos', 1, 'Zebulom e Naftali, citadas em Isaías 9:1, eram...', '["As regiões mais ricas de Israel","Das primeiras áreas atingidas pela Assíria, onde Jesus depois foi morar","Cidades do Egito","As tribos dos sacerdotes"]', 1, 'Mateus 4:13–16 mostra Jesus indo morar justamente ali: a luz chegou onde a escuridão começou.'),
(1, 'pos', 2, 'Qual destes títulos NÃO aparece em Isaías 9:6?', '["Maravilhoso Conselheiro","Pai da Eternidade","Leão de Judá","Príncipe da Paz"]', 2, 'Os quatro títulos são: Maravilhoso Conselheiro, Deus Forte, Pai da Eternidade e Príncipe da Paz.'),
(1, 'pos', 3, 'Qual foi a primeira mensagem de Jesus em Mateus 4:17?', '["Amai-vos uns aos outros","Arrependei-vos, porque é chegado o Reino dos céus","Eu sou a luz do mundo","Bem-aventurados os pobres de espírito"]', 1, 'A chegada da luz exige uma resposta: não só celebração, mas transformação.'),
(1, 'pos', 4, 'Segundo a aula, o que é arrependimento?', '["Sentir tristeza pelo que fez","Reconhecer nossa condição, mudar a maneira de pensar e voltar-se para Deus","Pedir desculpas a quem magoamos","Ir mais vezes à igreja"]', 1, 'Arrependimento não é só tristeza: é abandonar o caminho do pecado e voltar-se para o Senhor.');

commit;

select l.number, l.title, l.status, l.lesson_at, public._pre_open(l) as pre_aberto, public._pos_open(l) as pos_liberado,
  (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pre') as pre,
  (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pos') as pos,
  jsonb_array_length(l.verses) as versiculos
from public.lessons l where l.id = 1;
