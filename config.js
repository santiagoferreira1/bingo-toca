// ============================================================
// CONFIGURAÇÃO DO BINGO DA TOCA
// Este é o único arquivo que você precisa editar.
// ============================================================

// 1) Cole aqui o objeto firebaseConfig que o Firebase mostra em
//    Configurações do projeto > Seus apps > App da Web.
//    Enquanto estiver null, o site roda em MODO DEMONSTRAÇÃO
//    (os dados ficam só no navegador, servem para testar).
export const firebaseConfig = null;

/* Exemplo de como fica depois de colar:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "bingo-da-toca.firebaseapp.com",
  projectId: "bingo-da-toca",
  storageBucket: "bingo-da-toca.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
*/

// 2) E-mail(s) de quem organiza o bingo (o mesmo usuário criado em
//    Authentication no Firebase). Use o mesmo e-mail no arquivo
//    firestore.rules. Em letras minúsculas.
export const emailsOrganizadores = ["seu-email@gmail.com"];
