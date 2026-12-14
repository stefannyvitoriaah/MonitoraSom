import fs from "node:fs";
import { expect, test } from "@playwright/test";
import {
  BACKEND_URL,
  criarArquivoWavTemporario,
  removerArquivoSilencioso,
} from "../helpers/fixtures";

test.describe("2. Fluxo Completo Ponta a Ponta na Interface (Next.js + API + PostgreSQL)", () => {
  test("upload -> rotulação -> edição -> persistência (F5) -> histórico -> download & exportação JSON/CSV -> exclusão em cascata", async ({
    page,
    request,
  }) => {
    const arquivoTemp = criarArquivoWavTemporario("e2e-jornada.wav");
    const tituloCustomizado = `E2E Audio Monitorado ${Date.now()}`;
    const descricaoCustomizada = "Descrição validada no teste E2E ponta a ponta.";
    const rotuloPrincipal = "Sabiá-laranjeira E2E";
    const rotuloTemporario = "Rótulo Removível E2E";

    let audioId = "";

    try {
      // 1. Acessa a página inicial e faz upload pelo dropzone
      await page.goto("/");
      await expect(
        page.getByRole("button", { name: /Enviar áudios/i })
      ).toBeVisible();

      const uploadResponsePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/audios") &&
          res.request().method() === "POST",
        { timeout: 60_000 }
      );

      await page
        .getByRole("button", { name: /Enviar áudios/i })
        .locator('input[type="file"]')
        .setInputFiles(arquivoTemp);

      const uploadResponse = await uploadResponsePromise;
      expect(uploadResponse.status()).toBe(201);
      const uploadPayload = await uploadResponse.json();
      audioId = uploadPayload.audio.id;
      const nomeInicial = uploadPayload.audio.nomeOriginal as string;

      // Confirma que o áudio apareceu na barra lateral "Arquivos carregados" e abre para rotulação
      const itemSidebar = page
        .locator(`button[title="${nomeInicial}"]`)
        .first();
      await expect(itemSidebar).toBeVisible();
      await itemSidebar.click();

      // 2. Na tela de Rotulação, edita o título via modal Liquid Glass
      await expect(
        page.getByRole("heading", { name: nomeInicial })
      ).toBeVisible();

      await page
        .getByRole("button", { name: "Editar título do áudio" })
        .click();
      const inputModalTitulo = page.locator("#feedback-dialogo-texto-input");
      await expect(inputModalTitulo).toBeVisible();
      await inputModalTitulo.fill(tituloCustomizado);
      await page.getByRole("button", { name: "Salvar título" }).click();

      await expect(
        page.getByRole("heading", { name: tituloCustomizado })
      ).toBeVisible();

      // 3. Edita a descrição no card de IA
      await page.getByRole("button", { name: "Editar descrição" }).click();
      await page
        .getByLabel("Descrição completa do áudio")
        .fill(descricaoCustomizada);
      await page.getByRole("button", { name: "Salvar descrição" }).click();
      await expect(page.getByText(descricaoCustomizada)).toBeVisible();

      // 4. Cria dois rótulos pelo formulário de rotulação
      // 4. Cria dois rótulos pelo formulário de rotulação
      const formRotulacao = page.getByRole("form", {
        name: "Formulário de rotulação",
      });
      const painelRotulos = page.getByRole("region", {
        name: "Rótulos do arquivo",
      });
      const btnAdicionarRotulo = formRotulacao.getByRole("button", {
        name: "Adicionar rótulo",
      });
      const campoRotulo = formRotulacao.locator("input[data-campo-rotulo]");

      await campoRotulo.fill(rotuloPrincipal);
      await formRotulacao.getByLabel("Tipo").selectOption("canto");
      await formRotulacao.getByLabel("Identificação").selectOption("certa");
      await formRotulacao
        .getByLabel("Comentários")
        .fill("Teste automatizado Playwright");
      await btnAdicionarRotulo.click();
      await expect(
        painelRotulos.getByText(rotuloPrincipal, { exact: true })
      ).toBeVisible();

      await campoRotulo.fill(rotuloTemporario);
      await btnAdicionarRotulo.click();
      await expect(
        painelRotulos.getByText(rotuloTemporario, { exact: true })
      ).toBeVisible();

      // 5. Recarrega a página (F5) e comprova persistência real no PostgreSQL
      await page.reload();
      await expect(
        page.getByRole("heading", { name: tituloCustomizado })
      ).toBeVisible();
      await expect(page.getByText(descricaoCustomizada)).toBeVisible();
      await expect(
        painelRotulos.getByText(rotuloPrincipal, { exact: true })
      ).toBeVisible();
      await expect(
        painelRotulos.getByText(rotuloTemporario, { exact: true })
      ).toBeVisible();

      // 6. Remove o rótulo temporário pela UI e confirma no modal Liquid Glass
      await painelRotulos
        .locator("li", { hasText: rotuloTemporario })
        .locator("button")
        .click();
      let btnConfirmarExclusaoRotulo = page.getByRole("button", {
        name: "Excluir rótulo",
      });
      if (
        await btnConfirmarExclusaoRotulo
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        await btnConfirmarExclusaoRotulo.click();
      }
      await expect(
        painelRotulos.getByText(rotuloTemporario, { exact: true })
      ).toHaveCount(0);

      // 5. Recarrega a página (F5) e comprova persistência real no PostgreSQL
      await page.reload();
      await expect(
        page.getByRole("heading", { name: tituloCustomizado })
      ).toBeVisible();
      await expect(page.getByText(descricaoCustomizada)).toBeVisible();
      await expect(page.getByText(rotuloPrincipal)).toBeVisible();
      await expect(page.getByText(rotuloTemporario)).toBeVisible();

      // 6. Remove o rótulo temporário pela UI e confirma no modal Liquid Glass
      await page
        .locator("li", { hasText: rotuloTemporario })
        .locator("button")
        .click();
      btnConfirmarExclusaoRotulo = page.getByRole("button", {
        name: "Excluir rótulo",
      });
      if (
        await btnConfirmarExclusaoRotulo
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        await btnConfirmarExclusaoRotulo.click();
      }
      await expect(page.getByText(rotuloTemporario)).toHaveCount(0);

      // 7. Navega para o Histórico e testa busca + visualização de descrição e rótulos
      await page.goto("/historico");
      const campoBusca = page.getByPlaceholder(
        "Buscar por título, descrição ou rótulo"
      );
      await campoBusca.fill(tituloCustomizado);

      const linhaAudio = page.locator("li", { hasText: tituloCustomizado }).first();
      await expect(linhaAudio).toBeVisible();
      await expect(linhaAudio.getByText(descricaoCustomizada)).toBeVisible();
      await expect(linhaAudio.getByText(rotuloPrincipal)).toBeVisible();

      // 8. Seleciona o áudio e valida Exportação JSON
      await page
        .getByRole("checkbox", { name: `Selecionar ${tituloCustomizado}` })
        .check();

      const [downloadJson] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Exportar JSON" }).click(),
      ]);
      expect(downloadJson.suggestedFilename()).toMatch(/\.json$/);
      const caminhoJson = await downloadJson.path();
      expect(caminhoJson).toBeTruthy();
      const jsonExportado = JSON.parse(fs.readFileSync(caminhoJson!, "utf-8"));
      expect(jsonExportado.audios).toHaveLength(1);
      expect(jsonExportado.audios[0].nomeOriginal).toBe(tituloCustomizado);
      expect(jsonExportado.audios[0].descricao).toBe(descricaoCustomizada);
      expect(jsonExportado.audios[0].rotulos[0].texto).toBe(rotuloPrincipal);

      // 9. Valida Exportação CSV
      const [downloadCsv] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Exportar CSV" }).click(),
      ]);
      expect(downloadCsv.suggestedFilename()).toMatch(/\.csv$/);
      const caminhoCsv = await downloadCsv.path();
      expect(caminhoCsv).toBeTruthy();
      const conteudoCsv = fs.readFileSync(caminhoCsv!, "utf-8");
      expect(conteudoCsv).toContain("audio_id,nome_original,descricao");
      expect(conteudoCsv).toContain(tituloCustomizado);
      expect(conteudoCsv).toContain(rotuloPrincipal);

      // 10. Valida Download do arquivo de áudio
      const [downloadAudio] = await Promise.all([
        page.waitForEvent("download"),
        page
          .getByRole("button", { name: `Baixar ${tituloCustomizado}` })
          .click(),
      ]);
      const caminhoAudioBaixado = await downloadAudio.path();
      expect(caminhoAudioBaixado).toBeTruthy();
      expect(fs.statSync(caminhoAudioBaixado!).size).toBeGreaterThan(1000);

      // 11. Exclui o áudio pelo Histórico e valida remoção em cascata no banco
      await page
        .getByRole("button", { name: `Excluir ${tituloCustomizado}` })
        .click();
      const btnConfirmarExclusaoAudio = page.getByRole("button", {
        name: "Excluir áudio",
      });
      if (
        await btnConfirmarExclusaoAudio
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        await btnConfirmarExclusaoAudio.click();
      }

      await expect(linhaAudio).toHaveCount(0);

      // Confirma via API que o áudio e seus rótulos foram apagados no PostgreSQL
      const resCheck = await request.get(`${BACKEND_URL}/api/audios/${audioId}`);
      expect(resCheck.status()).toBe(404);
      audioId = "";
    } finally {
      removerArquivoSilencioso(arquivoTemp);
      if (audioId) {
        await request.delete(`${BACKEND_URL}/api/audios/${audioId}`).catch(() => {});
      }
    }
  });

  test("cenário de erro na UI: abrir áudio com ID inexistente exibe estado 'Áudio não encontrado'", async ({
    page,
  }) => {
    await page.goto("/?audio=00000000-0000-0000-0000-000000000000");
    await expect(page.getByText("Áudio não encontrado")).toBeVisible();
  });
});