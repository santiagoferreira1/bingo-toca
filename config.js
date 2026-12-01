// ============================================================
// CONFIGURAÇÃO DO BINGO DA TOCA
// Este é o único arquivo que você precisa editar.
// ============================================================

// 1) Cole aqui o objeto firebaseConfig que o Firebase mostra em
//    Configurações do projeto > Seus apps > App da Web.
//    Enquanto estiver null, o site roda em MODO DEMONSTRAÇÃO
//    (os dados ficam só no navegador, servem para testar).
export const firebaseConfig = {
  apiKey: "AIzaSyA2k8sP8chLSKiul9uGULrh5i0v0N-5SAE",
  authDomain: "bingo-toca.firebaseapp.com",
  projectId: "bingo-toca",
  storageBucket: "bingo-toca.firebasestorage.app",
  messagingSenderId: "888624511656",
  appId: "1:888624511656:web:ddc26624c254649f88609d",
  measurementId: "G-XTR2HFWMSJ"
};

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
export const emailsOrganizadores = ["tocadoroshan.luderia@gmail.com"];
