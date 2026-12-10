import { Player, PlayerAttributes, Position } from '../types/game';

interface RawPlayerSeed {
  name: string;
  nationality: string;
  realClub: string;
  position: Position;
  age: number;
  overall: number;
}

// 100% Real Players from Brasileirão Série A Clubs
const REAL_PLAYER_SEEDS: RawPlayerSeed[] = [
  // Goleiros (26)
  { name: 'Weverton', nationality: 'Brasil', realClub: 'Palmeiras', position: 'GK', age: 37, overall: 82 },
  { name: 'Agustín Rossi', nationality: 'Argentina', realClub: 'Flamengo', position: 'GK', age: 29, overall: 82 },
  { name: 'John Victor', nationality: 'Brasil', realClub: 'Botafogo', position: 'GK', age: 29, overall: 81 },
  { name: 'Hugo Souza', nationality: 'Brasil', realClub: 'Corinthians', position: 'GK', age: 26, overall: 81 },
  { name: 'Éverson', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'GK', age: 34, overall: 80 },
  { name: 'Sergio Rochet', nationality: 'Uruguai', realClub: 'Internacional', position: 'GK', age: 31, overall: 81 },
  { name: 'Rafael Pires', nationality: 'Brasil', realClub: 'São Paulo', position: 'GK', age: 35, overall: 79 },
  { name: 'Fábio Lopes', nationality: 'Brasil', realClub: 'Fluminense', position: 'GK', age: 44, overall: 80 },
  { name: 'Léo Jardim', nationality: 'Brasil', realClub: 'Vasco', position: 'GK', age: 29, overall: 80 },
  { name: 'Cássio Ramos', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'GK', age: 37, overall: 79 },
  { name: 'João Ricardo', nationality: 'Brasil', realClub: 'Fortaleza', position: 'GK', age: 36, overall: 79 },
  { name: 'Marcos Felipe', nationality: 'Brasil', realClub: 'Bahia', position: 'GK', age: 28, overall: 78 },
  { name: 'Gabriel Brazão', nationality: 'Brasil', realClub: 'Santos', position: 'GK', age: 24, overall: 78 },
  { name: 'Cleiton Schwengber', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'GK', age: 27, overall: 77 },
  { name: 'Tiago Volpi', nationality: 'Brasil', realClub: 'Grêmio', position: 'GK', age: 34, overall: 77 },
  { name: 'Lucas Arcanjo', nationality: 'Brasil', realClub: 'Vitória', position: 'GK', age: 26, overall: 77 },
  { name: 'Matheus Cunha', nationality: 'Brasil', realClub: 'Flamengo', position: 'GK', age: 23, overall: 76 },
  { name: 'Marcelo Lomba', nationality: 'Brasil', realClub: 'Palmeiras', position: 'GK', age: 38, overall: 75 },
  { name: 'Gatito Fernández', nationality: 'Paraguai', realClub: 'Botafogo', position: 'GK', age: 36, overall: 76 },
  { name: 'Anthoni Souza', nationality: 'Brasil', realClub: 'Internacional', position: 'GK', age: 23, overall: 75 },
  { name: 'Gabriel Grando', nationality: 'Brasil', realClub: 'Grêmio', position: 'GK', age: 24, overall: 74 },
  { name: 'Caíque França', nationality: 'Brasil', realClub: 'Sport', position: 'GK', age: 29, overall: 75 },
  { name: 'Bruno Ferreira', nationality: 'Brasil', realClub: 'Ceará', position: 'GK', age: 30, overall: 74 },
  { name: 'Alex Muralha', nationality: 'Brasil', realClub: 'Mirassol', position: 'GK', age: 35, overall: 73 },
  { name: 'Gustavo Júnio', nationality: 'Brasil', realClub: 'Juventude', position: 'GK', age: 31, overall: 74 },
  { name: 'Jandrei Chitolina', nationality: 'Brasil', realClub: 'São Paulo', position: 'GK', age: 32, overall: 73 },

  // Defensores (74)
  { name: 'Gustavo Gómez', nationality: 'Paraguai', realClub: 'Palmeiras', position: 'DEF', age: 31, overall: 83 },
  { name: 'Léo Ortiz', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 29, overall: 82 },
  { name: 'Danilo Luiz', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 33, overall: 81 },
  { name: 'Thiago Silva', nationality: 'Brasil', realClub: 'Fluminense', position: 'DEF', age: 40, overall: 82 },
  { name: 'Guilherme Arana', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'DEF', age: 27, overall: 81 },
  { name: 'Joaquín Piquerez', nationality: 'Uruguai', realClub: 'Palmeiras', position: 'DEF', age: 26, overall: 81 },
  { name: 'Murilo Cerqueira', nationality: 'Brasil', realClub: 'Palmeiras', position: 'DEF', age: 27, overall: 81 },
  { name: 'Fabrício Bruno', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'DEF', age: 28, overall: 81 },
  { name: 'Bastos Quissanga', nationality: 'Angola', realClub: 'Botafogo', position: 'DEF', age: 33, overall: 80 },
  { name: 'Alexander Barboza', nationality: 'Argentina', realClub: 'Botafogo', position: 'DEF', age: 29, overall: 80 },
  { name: 'Alex Telles', nationality: 'Brasil', realClub: 'Botafogo', position: 'DEF', age: 32, overall: 80 },
  { name: 'Vitão', nationality: 'Brasil', realClub: 'Internacional', position: 'DEF', age: 25, overall: 80 },
  { name: 'Wesley França', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 21, overall: 80 },
  { name: 'Léo Pereira', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 29, overall: 80 },
  { name: 'Alex Sandro', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 34, overall: 79 },
  { name: 'Ayrton Lucas', nationality: 'Brasil', realClub: 'Flamengo', position: 'DEF', age: 27, overall: 79 },
  { name: 'Robert Arboleda', nationality: 'Equador', realClub: 'São Paulo', position: 'DEF', age: 33, overall: 80 },
  { name: 'Alan Franco', nationality: 'Argentina', realClub: 'São Paulo', position: 'DEF', age: 28, overall: 79 },
  { name: 'Junior Alonso', nationality: 'Paraguai', realClub: 'Atlético-MG', position: 'DEF', age: 32, overall: 79 },
  { name: 'Lyanco Vojnovic', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'DEF', age: 28, overall: 78 },
  { name: 'William Furtado', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'DEF', age: 29, overall: 79 },
  { name: 'Marlon Xavier', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'DEF', age: 27, overall: 78 },
  { name: 'Félix Torres', nationality: 'Equador', realClub: 'Corinthians', position: 'DEF', age: 28, overall: 78 },
  { name: 'André Ramalho', nationality: 'Brasil', realClub: 'Corinthians', position: 'DEF', age: 33, overall: 78 },
  { name: 'Matheuzinho', nationality: 'Brasil', realClub: 'Corinthians', position: 'DEF', age: 24, overall: 77 },
  { name: 'Rodrigo Garro', nationality: 'Argentina', realClub: 'Corinthians', position: 'MID', age: 27, overall: 82 },
  { name: 'Walter Kannemann', nationality: 'Argentina', realClub: 'Grêmio', position: 'DEF', age: 33, overall: 78 },
  { name: 'Rodrigo Ely', nationality: 'Brasil', realClub: 'Grêmio', position: 'DEF', age: 31, overall: 76 },
  { name: 'Lucas Piton', nationality: 'Brasil', realClub: 'Vasco', position: 'DEF', age: 24, overall: 78 },
  { name: 'Paulo Henrique', nationality: 'Brasil', realClub: 'Vasco', position: 'DEF', age: 28, overall: 77 },
  { name: 'João Victor', nationality: 'Brasil', realClub: 'Vasco', position: 'DEF', age: 26, overall: 77 },
  { name: 'Lucas Halter', nationality: 'Brasil', realClub: 'Vitória', position: 'DEF', age: 24, overall: 76 },
  { name: 'Tinga', nationality: 'Brasil', realClub: 'Fortaleza', position: 'DEF', age: 31, overall: 77 },
  { name: 'Emanuel Brítez', nationality: 'Argentina', realClub: 'Fortaleza', position: 'DEF', age: 32, overall: 77 },
  { name: 'Benjamín Kuscevic', nationality: 'Chile', realClub: 'Fortaleza', position: 'DEF', age: 28, overall: 76 },
  { name: 'Bruno Pacheco', nationality: 'Brasil', realClub: 'Fortaleza', position: 'DEF', age: 33, overall: 76 },
  { name: 'Santiago Arias', nationality: 'Colômbia', realClub: 'Bahia', position: 'DEF', age: 33, overall: 77 },
  { name: 'Luciano Juba', nationality: 'Brasil', realClub: 'Bahia', position: 'DEF', age: 25, overall: 77 },
  { name: 'Kanu', nationality: 'Brasil', realClub: 'Bahia', position: 'DEF', age: 27, overall: 76 },
  { name: 'Gabriel Xavier', nationality: 'Brasil', realClub: 'Bahia', position: 'DEF', age: 23, overall: 76 },
  { name: 'Marcos Rocha', nationality: 'Brasil', realClub: 'Palmeiras', position: 'DEF', age: 36, overall: 77 },
  { name: 'Mayke Rocha', nationality: 'Brasil', realClub: 'Palmeiras', position: 'DEF', age: 32, overall: 78 },
  { name: 'Agustín Giay', nationality: 'Argentina', realClub: 'Palmeiras', position: 'DEF', age: 21, overall: 76 },
  { name: 'Samuel Xavier', nationality: 'Brasil', realClub: 'Fluminense', position: 'DEF', age: 34, overall: 77 },
  { name: 'Ignácio da Silva', nationality: 'Brasil', realClub: 'Fluminense', position: 'DEF', age: 28, overall: 77 },
  { name: 'Gabriel Fuentes', nationality: 'Colômbia', realClub: 'Fluminense', position: 'DEF', age: 28, overall: 76 },
  { name: 'Vitinho', nationality: 'Brasil', realClub: 'Botafogo', position: 'DEF', age: 25, overall: 78 },
  { name: 'Cuiabano', nationality: 'Brasil', realClub: 'Botafogo', position: 'DEF', age: 22, overall: 77 },
  { name: 'Alexandro Bernabei', nationality: 'Argentina', realClub: 'Internacional', position: 'DEF', age: 24, overall: 79 },
  { name: 'Braian Aguirre', nationality: 'Argentina', realClub: 'Internacional', position: 'DEF', age: 24, overall: 76 },
  { name: 'Gabriel Mercado', nationality: 'Argentina', realClub: 'Internacional', position: 'DEF', age: 37, overall: 76 },
  { name: 'Igor Vinícius', nationality: 'Brasil', realClub: 'São Paulo', position: 'DEF', age: 27, overall: 76 },
  { name: 'Enzo Díaz', nationality: 'Argentina', realClub: 'São Paulo', position: 'DEF', age: 29, overall: 77 },
  { name: 'Wendell Nascimento', nationality: 'Brasil', realClub: 'São Paulo', position: 'DEF', age: 31, overall: 78 },
  { name: 'Zé Ivaldo', nationality: 'Brasil', realClub: 'Santos', position: 'DEF', age: 27, overall: 76 },
  { name: 'Gilberto Moraes', nationality: 'Brasil', realClub: 'Santos', position: 'DEF', age: 31, overall: 76 },
  { name: 'Escobar Gonzalo', nationality: 'Argentina', realClub: 'Santos', position: 'DEF', age: 27, overall: 75 },
  { name: 'Juninho Capixaba', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'DEF', age: 27, overall: 77 },
  { name: 'Eduardo Santos', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'DEF', age: 27, overall: 75 },
  { name: 'Wagner Leonardo', nationality: 'Brasil', realClub: 'Grêmio', position: 'DEF', age: 25, overall: 77 },
  { name: 'João Lucas', nationality: 'Brasil', realClub: 'Grêmio', position: 'DEF', age: 26, overall: 75 },
  { name: 'Lucas Esteves', nationality: 'Brasil', realClub: 'Grêmio', position: 'DEF', age: 24, overall: 75 },
  { name: 'Neris', nationality: 'Brasil', realClub: 'Vitória', position: 'DEF', age: 32, overall: 74 },
  { name: 'Edu Ribeiro', nationality: 'Brasil', realClub: 'Vitória', position: 'DEF', age: 24, overall: 74 },
  { name: 'Raul Cáceres', nationality: 'Paraguai', realClub: 'Vitória', position: 'DEF', age: 33, overall: 74 },
  { name: 'Alan Ruschel', nationality: 'Brasil', realClub: 'Juventude', position: 'DEF', age: 35, overall: 73 },
  { name: 'Rodrigo Sam', nationality: 'Brasil', realClub: 'Juventude', position: 'DEF', age: 29, overall: 73 },
  { name: 'Rafael Thyere', nationality: 'Brasil', realClub: 'Sport', position: 'DEF', age: 31, overall: 75 },
  { name: 'Igor Cariús', nationality: 'Brasil', realClub: 'Sport', position: 'DEF', age: 31, overall: 73 },
  { name: 'Matheus Bahia', nationality: 'Brasil', realClub: 'Ceará', position: 'DEF', age: 25, overall: 74 },
  { name: 'Willian Machado', nationality: 'Brasil', realClub: 'Ceará', position: 'DEF', age: 28, overall: 73 },
  { name: 'Lucas Ramon', nationality: 'Brasil', realClub: 'Mirassol', position: 'DEF', age: 30, overall: 73 },
  { name: 'João Victor', nationality: 'Brasil', realClub: 'Mirassol', position: 'DEF', age: 27, overall: 73 },
  { name: 'Guillermo Varela', nationality: 'Uruguai', realClub: 'Flamengo', position: 'DEF', age: 31, overall: 78 },
  { name: 'Matías Viña', nationality: 'Uruguai', realClub: 'Flamengo', position: 'DEF', age: 27, overall: 79 },

  // Meio-Campistas (74)
  { name: 'Gerson Santos', nationality: 'Brasil', realClub: 'Flamengo', position: 'MID', age: 27, overall: 84 },
  { name: 'Giorgian de Arrascaeta', nationality: 'Uruguai', realClub: 'Flamengo', position: 'MID', age: 30, overall: 84 },
  { name: 'Nicolás de la Cruz', nationality: 'Uruguai', realClub: 'Flamengo', position: 'MID', age: 27, overall: 82 },
  { name: 'Raphael Veiga', nationality: 'Brasil', realClub: 'Palmeiras', position: 'MID', age: 29, overall: 83 },
  { name: 'Richard Ríos', nationality: 'Colômbia', realClub: 'Palmeiras', position: 'MID', age: 24, overall: 81 },
  { name: 'Alan Patrick', nationality: 'Brasil', realClub: 'Internacional', position: 'MID', age: 33, overall: 82 },
  { name: 'Lucas Moura', nationality: 'Brasil', realClub: 'São Paulo', position: 'MID', age: 32, overall: 82 },
  { name: 'Oscar Emboaba', nationality: 'Brasil', realClub: 'São Paulo', position: 'MID', age: 33, overall: 81 },
  { name: 'Matheus Pereira', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'MID', age: 28, overall: 82 },
  { name: 'Jhon Arias', nationality: 'Colômbia', realClub: 'Fluminense', position: 'MID', age: 27, overall: 82 },
  { name: 'Savarino', nationality: 'Venezuela', realClub: 'Botafogo', position: 'MID', age: 28, overall: 81 },
  { name: 'Marlon Freitas', nationality: 'Brasil', realClub: 'Botafogo', position: 'MID', age: 29, overall: 80 },
  { name: 'Gregore', nationality: 'Brasil', realClub: 'Botafogo', position: 'MID', age: 31, overall: 80 },
  { name: 'Gustavo Scarpa', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'MID', age: 31, overall: 81 },
  { name: 'Aníbal Moreno', nationality: 'Argentina', realClub: 'Palmeiras', position: 'MID', age: 25, overall: 80 },
  { name: 'Erick Pulgar', nationality: 'Chile', realClub: 'Flamengo', position: 'MID', age: 31, overall: 80 },
  { name: 'Léo Fernández', nationality: 'Uruguai', realClub: 'Fluminense', position: 'MID', age: 26, overall: 79 },
  { name: 'Paulo Henrique Ganso', nationality: 'Brasil', realClub: 'Fluminense', position: 'MID', age: 35, overall: 79 },
  { name: 'Éverton Ribeiro', nationality: 'Brasil', realClub: 'Bahia', position: 'MID', age: 35, overall: 80 },
  { name: 'Cauly Oliveira', nationality: 'Brasil', realClub: 'Bahia', position: 'MID', age: 29, overall: 79 },
  { name: 'Jean Lucas', nationality: 'Brasil', realClub: 'Bahia', position: 'MID', age: 26, overall: 79 },
  { name: 'Caio Alexandre', nationality: 'Brasil', realClub: 'Bahia', position: 'MID', age: 26, overall: 78 },
  { name: 'Philippe Coutinho', nationality: 'Brasil', realClub: 'Vasco', position: 'MID', age: 32, overall: 79 },
  { name: 'Dimitri Payet', nationality: 'França', realClub: 'Vasco', position: 'MID', age: 37, overall: 77 },
  { name: 'Mathías Villasanti', nationality: 'Paraguai', realClub: 'Grêmio', position: 'MID', age: 28, overall: 80 },
  { name: 'Franco Cristaldo', nationality: 'Argentina', realClub: 'Grêmio', position: 'MID', age: 28, overall: 79 },
  { name: 'Pablo Maia', nationality: 'Brasil', realClub: 'São Paulo', position: 'MID', age: 23, overall: 79 },
  { name: 'Alisson Euler', nationality: 'Brasil', realClub: 'São Paulo', position: 'MID', age: 31, overall: 79 },
  { name: 'André Carrillo', nationality: 'Peru', realClub: 'Corinthians', position: 'MID', age: 33, overall: 79 },
  { name: 'José Martínez', nationality: 'Venezuela', realClub: 'Corinthians', position: 'MID', age: 30, overall: 78 },
  { name: 'Breno Bidon', nationality: 'Brasil', realClub: 'Corinthians', position: 'MID', age: 20, overall: 77 },
  { name: 'Matheus Henrique', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'MID', age: 27, overall: 79 },
  { name: 'Lucas Romero', nationality: 'Argentina', realClub: 'Cruzeiro', position: 'MID', age: 30, overall: 78 },
  { name: 'Eduardo Dudu', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'MID', age: 33, overall: 78 },
  { name: 'Alan Franco', nationality: 'Equador', realClub: 'Atlético-MG', position: 'MID', age: 26, overall: 78 },
  { name: 'Fausto Vera', nationality: 'Argentina', realClub: 'Atlético-MG', position: 'MID', age: 24, overall: 77 },
  { name: 'Rubens Dias', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'MID', age: 23, overall: 76 },
  { name: 'Yago Pikachu', nationality: 'Brasil', realClub: 'Fortaleza', position: 'MID', age: 32, overall: 78 },
  { name: 'Tomás Pochettino', nationality: 'Argentina', realClub: 'Fortaleza', position: 'MID', age: 29, overall: 78 },
  { name: 'Zé Welison', nationality: 'Brasil', realClub: 'Fortaleza', position: 'MID', age: 29, overall: 76 },
  { name: 'Hércules Pereira', nationality: 'Brasil', realClub: 'Fluminense', position: 'MID', age: 24, overall: 78 },
  { name: 'Matheus Martinelli', nationality: 'Brasil', realClub: 'Fluminense', position: 'MID', age: 23, overall: 78 },
  { name: 'Fernando Reges', nationality: 'Brasil', realClub: 'Internacional', position: 'MID', age: 37, overall: 78 },
  { name: 'Thiago Maia', nationality: 'Brasil', realClub: 'Internacional', position: 'MID', age: 27, overall: 77 },
  { name: 'Bruno Tabata', nationality: 'Brasil', realClub: 'Internacional', position: 'MID', age: 27, overall: 76 },
  { name: 'Maurício Magalhães', nationality: 'Brasil', realClub: 'Palmeiras', position: 'MID', age: 23, overall: 79 },
  { name: 'Zé Rafael', nationality: 'Brasil', realClub: 'Santos', position: 'MID', age: 31, overall: 78 },
  { name: 'Diego Pituca', nationality: 'Brasil', realClub: 'Santos', position: 'MID', age: 32, overall: 77 },
  { name: 'João Schmidt', nationality: 'Brasil', realClub: 'Santos', position: 'MID', age: 31, overall: 77 },
  { name: 'Rollheiser Benjamín', nationality: 'Argentina', realClub: 'Santos', position: 'MID', age: 24, overall: 78 },
  { name: 'Lincoln Corrêa', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'MID', age: 26, overall: 76 },
  { name: 'Jhon Jhon', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'MID', age: 22, overall: 76 },
  { name: 'Lucas Evangelista', nationality: 'Brasil', realClub: 'Palmeiras', position: 'MID', age: 30, overall: 78 },
  { name: 'Matheuzinho Silva', nationality: 'Brasil', realClub: 'Vitória', position: 'MID', age: 27, overall: 77 },
  { name: 'Willian Oliveira', nationality: 'Brasil', realClub: 'Vitória', position: 'MID', age: 31, overall: 75 },
  { name: 'Edenílson Santos', nationality: 'Brasil', realClub: 'Grêmio', position: 'MID', age: 35, overall: 76 },
  { name: 'Jair Rodrigues', nationality: 'Brasil', realClub: 'Vasco', position: 'MID', age: 30, overall: 76 },
  { name: 'Hugo Moura', nationality: 'Brasil', realClub: 'Vasco', position: 'MID', age: 27, overall: 75 },
  { name: 'Lucas Lima', nationality: 'Brasil', realClub: 'Sport', position: 'MID', age: 34, overall: 75 },
  { name: 'Fabrício Domínguez', nationality: 'Uruguai', realClub: 'Sport', position: 'MID', age: 26, overall: 75 },
  { name: 'Lucas Mugni', nationality: 'Argentina', realClub: 'Ceará', position: 'MID', age: 33, overall: 75 },
  { name: 'Lourenço Alves', nationality: 'Brasil', realClub: 'Ceará', position: 'MID', age: 27, overall: 74 },
  { name: 'Nenê Anderson', nationality: 'Brasil', realClub: 'Juventude', position: 'MID', age: 43, overall: 75 },
  { name: 'Jadson Alves', nationality: 'Brasil', realClub: 'Juventude', position: 'MID', age: 31, overall: 74 },
  { name: 'Danielzinho', nationality: 'Brasil', realClub: 'Mirassol', position: 'MID', age: 30, overall: 74 },
  { name: 'Gabriel Girotto', nationality: 'Brasil', realClub: 'Mirassol', position: 'MID', age: 32, overall: 74 },
  { name: 'Allan Rodrigues', nationality: 'Brasil', realClub: 'Flamengo', position: 'MID', age: 28, overall: 77 },
  { name: 'Evertton Araújo', nationality: 'Brasil', realClub: 'Flamengo', position: 'MID', age: 22, overall: 76 },
  { name: 'Santiago Rodríguez', nationality: 'Uruguai', realClub: 'Botafogo', position: 'MID', age: 25, overall: 79 },
  { name: 'Allan Marques', nationality: 'Brasil', realClub: 'Botafogo', position: 'MID', age: 34, overall: 77 },
  { name: 'Raniele Almeida', nationality: 'Brasil', realClub: 'Corinthians', position: 'MID', age: 28, overall: 77 },
  { name: 'Igor Coronado', nationality: 'Brasil', realClub: 'Corinthians', position: 'MID', age: 32, overall: 78 },
  { name: 'Luiz Gustavo', nationality: 'Brasil', realClub: 'São Paulo', position: 'MID', age: 37, overall: 77 },
  { name: 'Gabriel Menino', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'MID', age: 24, overall: 77 },

  // Atacantes (74)
  { name: 'Estêvão Willian', nationality: 'Brasil', realClub: 'Palmeiras', position: 'ATT', age: 17, overall: 84 },
  { name: 'Neymar Jr.', nationality: 'Brasil', realClub: 'Santos', position: 'ATT', age: 33, overall: 85 },
  { name: 'Pedro Guilherme', nationality: 'Brasil', realClub: 'Flamengo', position: 'ATT', age: 27, overall: 84 },
  { name: 'Hulk Paraíba', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'ATT', age: 38, overall: 83 },
  { name: 'Paulinho', nationality: 'Brasil', realClub: 'Palmeiras', position: 'ATT', age: 24, overall: 82 },
  { name: 'Vitor Roque', nationality: 'Brasil', realClub: 'Palmeiras', position: 'ATT', age: 20, overall: 81 },
  { name: 'Igor Jesus', nationality: 'Brasil', realClub: 'Botafogo', position: 'ATT', age: 24, overall: 82 },
  { name: 'Memphis Depay', nationality: 'Holanda', realClub: 'Corinthians', position: 'ATT', age: 31, overall: 82 },
  { name: 'Yuri Alberto', nationality: 'Brasil', realClub: 'Corinthians', position: 'ATT', age: 23, overall: 81 },
  { name: 'Bruno Henrique', nationality: 'Brasil', realClub: 'Flamengo', position: 'ATT', age: 34, overall: 80 },
  { name: 'Everton Cebolinha', nationality: 'Brasil', realClub: 'Flamengo', position: 'ATT', age: 28, overall: 80 },
  { name: 'Luiz Araújo', nationality: 'Brasil', realClub: 'Flamengo', position: 'ATT', age: 28, overall: 80 },
  { name: 'Gonzalo Plata', nationality: 'Equador', realClub: 'Flamengo', position: 'ATT', age: 24, overall: 79 },
  { name: 'Michael Delgado', nationality: 'Brasil', realClub: 'Flamengo', position: 'ATT', age: 28, overall: 79 },
  { name: 'Jonathan Calleri', nationality: 'Argentina', realClub: 'São Paulo', position: 'ATT', age: 31, overall: 80 },
  { name: 'Luciano Neves', nationality: 'Brasil', realClub: 'São Paulo', position: 'ATT', age: 31, overall: 79 },
  { name: 'Ferreirinha', nationality: 'Brasil', realClub: 'São Paulo', position: 'ATT', age: 27, overall: 77 },
  { name: 'Gabigol', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'ATT', age: 28, overall: 80 },
  { name: 'Kaio Jorge', nationality: 'Brasil', realClub: 'Cruzeiro', position: 'ATT', age: 23, overall: 79 },
  { name: 'Pablo Vegetti', nationality: 'Argentina', realClub: 'Vasco', position: 'ATT', age: 36, overall: 81 },
  { name: 'David Corrêa', nationality: 'Brasil', realClub: 'Vasco', position: 'ATT', age: 29, overall: 76 },
  { name: 'Rayan Vitor', nationality: 'Brasil', realClub: 'Vasco', position: 'ATT', age: 18, overall: 75 },
  { name: 'Rafael Borré', nationality: 'Colômbia', realClub: 'Internacional', position: 'ATT', age: 29, overall: 80 },
  { name: 'Enner Valencia', nationality: 'Equador', realClub: 'Internacional', position: 'ATT', age: 35, overall: 80 },
  { name: 'Wesley Ribeiro', nationality: 'Brasil', realClub: 'Internacional', position: 'ATT', age: 25, overall: 79 },
  { name: 'Germán Cano', nationality: 'Argentina', realClub: 'Fluminense', position: 'ATT', age: 37, overall: 79 },
  { name: 'Keno Marcos', nationality: 'Brasil', realClub: 'Fluminense', position: 'ATT', age: 35, overall: 77 },
  { name: 'Kevin Serna', nationality: 'Colômbia', realClub: 'Fluminense', position: 'ATT', age: 27, overall: 76 },
  { name: 'Juan Lucero', nationality: 'Argentina', realClub: 'Fortaleza', position: 'ATT', age: 33, overall: 79 },
  { name: 'Moisés Vieira', nationality: 'Brasil', realClub: 'Fortaleza', position: 'ATT', age: 28, overall: 78 },
  { name: 'Marinho Silva', nationality: 'Brasil', realClub: 'Fortaleza', position: 'ATT', age: 34, overall: 76 },
  { name: 'Martin Braithwaite', nationality: 'Dinamarca', realClub: 'Grêmio', position: 'ATT', age: 33, overall: 80 },
  { name: 'Matías Arezo', nationality: 'Uruguai', realClub: 'Grêmio', position: 'ATT', age: 22, overall: 77 },
  { name: 'Cristian Olivera', nationality: 'Uruguai', realClub: 'Grêmio', position: 'ATT', age: 22, overall: 77 },
  { name: 'Flaco López', nationality: 'Argentina', realClub: 'Palmeiras', position: 'ATT', age: 24, overall: 79 },
  { name: 'Facundo Torres', nationality: 'Uruguai', realClub: 'Palmeiras', position: 'ATT', age: 24, overall: 79 },
  { name: 'Felipe Anderson', nationality: 'Brasil', realClub: 'Palmeiras', position: 'ATT', age: 31, overall: 79 },
  { name: 'Rony Barbosa', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'ATT', age: 29, overall: 78 },
  { name: 'Tomás Cuello', nationality: 'Argentina', realClub: 'Atlético-MG', position: 'ATT', age: 24, overall: 77 },
  { name: 'Júnior Santos', nationality: 'Brasil', realClub: 'Atlético-MG', position: 'ATT', age: 30, overall: 79 },
  { name: 'Matheus Martins', nationality: 'Brasil', realClub: 'Botafogo', position: 'ATT', age: 21, overall: 77 },
  { name: 'Artur Victor', nationality: 'Brasil', realClub: 'Botafogo', position: 'ATT', age: 27, overall: 78 },
  { name: 'Rwan Cruz', nationality: 'Brasil', realClub: 'Botafogo', position: 'ATT', age: 23, overall: 75 },
  { name: 'Talles Magno', nationality: 'Brasil', realClub: 'Corinthians', position: 'ATT', age: 22, overall: 78 },
  { name: 'Ángel Romero', nationality: 'Paraguai', realClub: 'Corinthians', position: 'ATT', age: 32, overall: 77 },
  { name: 'Héctor Hernández', nationality: 'Espanha', realClub: 'Corinthians', position: 'ATT', age: 29, overall: 75 },
  { name: 'Guilherme Augusto', nationality: 'Brasil', realClub: 'Santos', position: 'ATT', age: 29, overall: 78 },
  { name: 'Tiquinho Soares', nationality: 'Brasil', realClub: 'Santos', position: 'ATT', age: 34, overall: 78 },
  { name: 'Yeferson Soteldo', nationality: 'Venezuela', realClub: 'Santos', position: 'ATT', age: 27, overall: 78 },
  { name: 'Thaciano Silva', nationality: 'Brasil', realClub: 'Santos', position: 'ATT', age: 29, overall: 76 },
  { name: 'Everaldo Stum', nationality: 'Brasil', realClub: 'Bahia', position: 'ATT', age: 33, overall: 76 },
  { name: 'Erick Pulga', nationality: 'Brasil', realClub: 'Bahia', position: 'ATT', age: 24, overall: 77 },
  { name: 'Luciano Rodríguez', nationality: 'Uruguai', realClub: 'Bahia', position: 'ATT', age: 21, overall: 77 },
  { name: 'Ademir Silva', nationality: 'Brasil', realClub: 'Bahia', position: 'ATT', age: 30, overall: 76 },
  { name: 'Eduardo Sasha', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'ATT', age: 33, overall: 77 },
  { name: 'Henry Mosquera', nationality: 'Colômbia', realClub: 'RB Bragantino', position: 'ATT', age: 23, overall: 75 },
  { name: 'Isidro Pitta', nationality: 'Paraguai', realClub: 'RB Bragantino', position: 'ATT', age: 25, overall: 77 },
  { name: 'Alerrandro Souza', nationality: 'Brasil', realClub: 'Vitória', position: 'ATT', age: 25, overall: 77 },
  { name: 'Osvaldo Lourenço', nationality: 'Brasil', realClub: 'Vitória', position: 'ATT', age: 37, overall: 74 },
  { name: 'Janderson Costa', nationality: 'Brasil', realClub: 'Vitória', position: 'ATT', age: 25, overall: 74 },
  { name: 'Lucas Barbosa', nationality: 'Brasil', realClub: 'RB Bragantino', position: 'ATT', age: 24, overall: 75 },
  { name: 'Erick Farias', nationality: 'Brasil', realClub: 'Juventude', position: 'ATT', age: 28, overall: 74 },
  { name: 'Gilberto Moraes Jr', nationality: 'Brasil', realClub: 'Juventude', position: 'ATT', age: 35, overall: 74 },
  { name: 'Gustavo Coutinho', nationality: 'Brasil', realClub: 'Sport', position: 'ATT', age: 26, overall: 74 },
  { name: 'Chrystian Barletta', nationality: 'Brasil', realClub: 'Sport', position: 'ATT', age: 23, overall: 74 },
  { name: 'Pedro Raul', nationality: 'Brasil', realClub: 'Ceará', position: 'ATT', age: 28, overall: 75 },
  { name: 'Aylon Tavarez', nationality: 'Brasil', realClub: 'Ceará', position: 'ATT', age: 32, overall: 74 },
  { name: 'Iury Castilho', nationality: 'Brasil', realClub: 'Mirassol', position: 'ATT', age: 29, overall: 73 },
  { name: 'Negueba', nationality: 'Brasil', realClub: 'Mirassol', position: 'ATT', age: 24, overall: 73 },
  { name: 'André Silva', nationality: 'Brasil', realClub: 'São Paulo', position: 'ATT', age: 27, overall: 77 },
  { name: 'Yannick Bolasie', nationality: 'RD Congo', realClub: 'Cruzeiro', position: 'ATT', age: 35, overall: 76 },
  { name: 'Lautaro Díaz', nationality: 'Argentina', realClub: 'Cruzeiro', position: 'ATT', age: 26, overall: 76 },
  { name: 'Vitinho Rocha', nationality: 'Brasil', realClub: 'Internacional', position: 'ATT', age: 25, overall: 77 },
  { name: 'Gustavo Mosquito', nationality: 'Brasil', realClub: 'Vitória', position: 'ATT', age: 27, overall: 75 },
];

function clampAttr(val: number): number {
  return Math.max(40, Math.min(97, Math.round(val)));
}

function buildAttributes(pos: Position, ovr: number, seedIdx: number): PlayerAttributes {
  const jitter = ((seedIdx * 7) % 7) - 3;
  switch (pos) {
    case 'GK':
      return {
        pace: clampAttr(ovr - 26 + jitter),
        shooting: clampAttr(ovr - 38),
        passing: clampAttr(ovr - 10 + jitter),
        dribbling: clampAttr(ovr - 22),
        defending: clampAttr(ovr + 3),
        physical: clampAttr(ovr - 1 + jitter),
      };
    case 'DEF':
      return {
        pace: clampAttr(ovr - 3 + jitter),
        shooting: clampAttr(ovr - 20),
        passing: clampAttr(ovr - 6 + jitter),
        dribbling: clampAttr(ovr - 10),
        defending: clampAttr(ovr + 3),
        physical: clampAttr(ovr + 2 - jitter),
      };
    case 'MID':
      return {
        pace: clampAttr(ovr - 4 + jitter),
        shooting: clampAttr(ovr - 5 - jitter),
        passing: clampAttr(ovr + 3),
        dribbling: clampAttr(ovr + 2 + jitter),
        defending: clampAttr(ovr - 9),
        physical: clampAttr(ovr - 5),
      };
    case 'ATT':
      return {
        pace: clampAttr(ovr + 2 + jitter),
        shooting: clampAttr(ovr + 3 - jitter),
        passing: clampAttr(ovr - 6),
        dribbling: clampAttr(ovr + 2),
        defending: clampAttr(ovr - 34),
        physical: clampAttr(ovr - 6 + jitter),
      };
  }
}

export function calculateMarketValue(overall: number, age: number): number {
  const base = Math.pow(Math.max(1, overall - 62), 1.6) * 0.45;
  const ageFactor = age <= 23 ? 1.25 : age >= 34 ? 0.68 : 1.0;
  return Math.max(1.2, Math.round(base * ageFactor * 10) / 10);
}

export function createRoomPlayerPool(roomId: number): Player[] {
  return REAL_PLAYER_SEEDS.map((seed, index) => {
    const potentialBonus = seed.age <= 22 ? 6 : seed.age <= 25 ? 3 : 1;
    return {
      id: `r${roomId}-p${index + 1}`,
      name: seed.name,
      nationality: seed.nationality,
      realClub: seed.realClub,
      position: seed.position,
      age: seed.age,
      overall: seed.overall,
      potential: Math.min(93, seed.overall + potentialBonus),
      marketValue: calculateMarketValue(seed.overall, seed.age),
      attributes: buildAttributes(seed.position, seed.overall, index),
      stamina: 100,
      yellowCards: 0,
      redCardSuspended: false,
      suspendedMatches: 0,
      injuredMatches: 0,
      goals: 0,
      assists: 0,
      trainingProgress: null,
    };
  });
}

const YOUTH_FIRST_NAMES = [
  'Cauã', 'Gabriel', 'Matheus', 'Lucas', 'Enzo', 'Pedro', 'Rafael', 'Thales',
  'Vitor', 'Luan', 'Breno', 'Iago', 'Kauê', 'Thiago', 'Murilo', 'Danilo',
  'Felipe', 'Bruno', 'Vinícius', 'Gustavo', 'João', 'Leonardo', 'Ruan', 'Davi',
];

const YOUTH_LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues',
  'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes',
  'Martins', 'Rocha', 'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Teixeira',
];

export function generateYouthProspect(
  roomId: number,
  tier: 'Nacional' | 'Sul-Americano' | 'Mundial',
  seedNum: number
): Player {
  const positions: Position[] = ['GK', 'DEF', 'MID', 'ATT'];
  const position = positions[Math.floor(Math.random() * positions.length)];
  const firstName = YOUTH_FIRST_NAMES[Math.floor(Math.random() * YOUTH_FIRST_NAMES.length)];
  const lastName = YOUTH_LAST_NAMES[Math.floor(Math.random() * YOUTH_LAST_NAMES.length)];

  const baseOvr = tier === 'Mundial' ? 67 : tier === 'Sul-Americano' ? 65 : 63;
  const overall = baseOvr + Math.floor(Math.random() * 4);
  const potential = tier === 'Mundial'
    ? 83 + Math.floor(Math.random() * 5)
    : tier === 'Sul-Americano'
    ? 80 + Math.floor(Math.random() * 5)
    : 77 + Math.floor(Math.random() * 4);

  const nationalities =
    tier === 'Nacional'
      ? ['Brasil']
      : tier === 'Sul-Americano'
      ? ['Brasil', 'Argentina', 'Uruguai', 'Colômbia', 'Paraguai']
      : ['Brasil', 'Argentina', 'Uruguai', 'Colômbia', 'Equador'];

  const nationality = nationalities[Math.floor(Math.random() * nationalities.length)];
  const roundsToEvolve = 15 + Math.floor(Math.random() * 6);

  return {
    id: `r${roomId}-youth-${Date.now()}-${seedNum}`,
    name: `${firstName} ${lastName}`,
    nationality,
    realClub: 'Base do Clube',
    position,
    age: 16 + Math.floor(Math.random() * 3),
    overall,
    potential,
    marketValue: calculateMarketValue(overall, 17),
    attributes: buildAttributes(position, overall, seedNum),
    stamina: 100,
    yellowCards: 0,
    redCardSuspended: false,
    suspendedMatches: 0,
    injuredMatches: 0,
    goals: 0,
    assists: 0,
    isProspect: true,
    prospectRoundsLeft: roundsToEvolve,
    trainingProgress: null,
  };
}
