import { Alert, Platform } from "react-native";

// No react-native-web, Alert.alert não exibe nada (nem chama os botões).
// Estas funções usam o diálogo do navegador na web e o Alert nativo no celular.

export function avisar(titulo: string, mensagem?: string) {
  if (Platform.OS === "web") {
    globalThis.alert?.(mensagem ? `${titulo}\n\n${mensagem}` : titulo);
    return;
  }
  Alert.alert(titulo, mensagem);
}

export function confirmar(
  titulo: string,
  mensagem: string,
  rotuloConfirmar = "Confirmar",
  destrutivo = false,
): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(
      Boolean(globalThis.confirm?.(`${titulo}\n\n${mensagem}`)),
    );
  }

  return new Promise((resolve) => {
    Alert.alert(
      titulo,
      mensagem,
      [
        { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
        {
          text: rotuloConfirmar,
          style: destrutivo ? "destructive" : "default",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
