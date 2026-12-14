
import "dotenv/config";
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

console.log("DATABASE_URL:", process.env.DATABASE_URL);

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const app = express();
const port = process.env.PORT || 3333;

app.use(cors());
app.use(express.json());

const uploadDir = path.resolve(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({ storage });

app.get('/', (req, res) => {
  res.json({ message: 'API do MonitoraSom rodando perfeitamente!' });
});

app.get('/api/audios', async (req, res) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const audios = await prisma.audio.findMany({
      where: search
        ? {
            OR: [
              {
                nomeOriginal: {
                  contains: search,
                  mode: 'insensitive'
                }
              },
              {
                rotulos: {
                  some: {
                    texto: {
                      contains: search,
                      mode: 'insensitive'
                    }
                  }
                }
              }
            ]
          }
        : undefined,
      include: {
        rotulos: true
      },
      orderBy: {
        dataEnvio: 'desc'
      }
    });

    return res.status(200).json(audios);
  } catch (error) {
    console.error('Erro ao listar áudios:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao consultar os áudios.'
    });
  }
});




// ==========================================
// Rota POST para Recebimento/Upload (Issue #19)
// ==========================================

app.post('/api/audios', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo foi enviado. Use o campo "file".' });
    }

    const nomeOriginal = req.body.nomeOriginal || req.file.originalname;
    const caminhoServidor = `uploads/${req.file.filename}`;

    const novoAudio = await prisma.audio.create({
      data: {
        nomeOriginal,
        caminhoServidor
      }
    });

    return res.status(201).json({
      message: 'Arquivo recebido e registrado com sucesso!',
      audio: novoAudio
    });
  } catch (error) {
    console.error('Erro ao realizar upload do áudio:', error);
    return res.status(500).json({ error: 'Erro interno do servidor ao salvar o arquivo.' });
  }
});

// ==========================================
// Exportação de áudios em JSON 
// ==========================================

// ==========================================
// Exportação de áudios JSON / CSV
// ==========================================

app.get('/api/audios/export', async (req, res) => {
  try {
    const { format } = req.query;

    const audios = await prisma.audio.findMany({
      include: {
        rotulos: true
      },
      orderBy: {
        dataEnvio: 'desc'
      }
    });


    // ==========================
    // Exportação JSON
    // ==========================

    if (format === 'json') {

      res.setHeader(
        'Content-Disposition',
        'attachment; filename="audios-export.json"'
      );

      res.setHeader(
        'Content-Type',
        'application/json'
      );

      return res.status(200).json(audios);
    }



    // ==========================
    // Exportação CSV
    // ==========================

    if (format === 'csv') {

      let csv =
        'audio_id,nomeOriginal,caminhoServidor,dataEnvio,rotulo\n';


      audios.forEach((audio) => {

        if (audio.rotulos.length === 0) {

          csv +=
            `"${audio.id}","${audio.nomeOriginal}","${audio.caminhoServidor}","${audio.dataEnvio}",""\n`;

        } else {

          audio.rotulos.forEach((rotulo) => {

            csv +=
              `"${audio.id}","${audio.nomeOriginal}","${audio.caminhoServidor}","${audio.dataEnvio}","${rotulo.texto}"\n`;

          });

        }

      });


      res.setHeader(
        'Content-Disposition',
        'attachment; filename="audios-export.csv"'
      );

      res.setHeader(
        'Content-Type',
        'text/csv'
      );


      return res.status(200).send(csv);
    }



    return res.status(400).json({
      error: 'Formato inválido. Use format=json ou format=csv.'
    });


  } catch (error) {

    console.error(
      'Erro ao exportar áudios:',
      error
    );

    return res.status(500).json({
      error: 'Erro interno do servidor ao exportar áudios.'
    });

  }
});

// ==========================================
// Rota GET para Detalhes de um Áudio Específico (Issue #54)
// ==========================================
app.get('/api/audios/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const audio = await prisma.audio.findUnique({
      where: { id },
      include: {
        rotulos: true
      }
    });

    if (!audio) {
      return res.status(404).json({ error: 'Áudio não encontrado.' });
    }

    return res.status(200).json(audio);
  } catch (error) {
    console.error('Erro ao buscar detalhes do áudio:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao buscar o áudio.'
    });
  }
});

// ==================================================
//         Endpoint de Download (Isuue 68)
// ==================================================
app.get('/api/audios/:id/download', async (req, res) => {
  try {
    const { id } = req.params;

    const audio = await prisma.audio.findUnique({
      where: { id }
    });

    if (!audio) {
      return res.status(404).json({
        error: 'Áudio não encontrado.'
      });
    }

    const nomeArquivo = path.basename(audio.caminhoServidor);
    const caminhoArquivo = path.join(uploadDir, nomeArquivo);

    if (!fs.existsSync(caminhoArquivo)) {
      return res.status(404).json({
        error: 'Arquivo físico não encontrado.'
      });
    }

    return res.download(
      caminhoArquivo,
      audio.nomeOriginal
    );

  } catch (error) {

    console.error('Erro ao baixar áudio:', error);

    return res.status(500).json({
      error: 'Erro interno do servidor.'
    });

  }
});


// ==========================================
// Rota DELETE de Áudios (Issue #27)
// ==========================================
app.delete('/api/audios/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const audio = await prisma.audio.findUnique({
      where: { id }
    });

    if (!audio) {
      return res.status(404).json({ error: 'Áudio não encontrado.' });
    }

    await prisma.audio.delete({
      where: { id }
    });

    return res.status(200).json({
      message: 'Áudio e rótulos vinculados excluídos com sucesso!'
    });
  } catch (error) {
    console.error('Erro ao excluir áudio:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao tentar excluir o áudio.'
    });
  }
});

app.put('/api/audios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nomeOriginal } = req.body;

    if (!nomeOriginal) {
      return res.status(400).json({
        error: 'O campo nomeOriginal é obrigatório para a atualização.'
      });
    }

    const audioExistente = await prisma.audio.findUnique({
      where: { id }
    });

    if (!audioExistente) {
      return res.status(404).json({ error: 'Áudio não encontrado.' });
    }

    const audioAtualizado = await prisma.audio.update({
      where: { id },
      data: {
        nomeOriginal
      }
    });

    return res.status(200).json({
      message: 'Áudio atualizado com sucesso!',
      audio: audioAtualizado
    });
  } catch (error) {
    console.error('Erro ao atualizar áudio:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao tentar atualizar o áudio.'
    });
  }
});

const TIPOS = ['chamado', 'canto'];
const CERTEZAS = ['certa', 'incerta'];
const COMPLETUDES = ['completo', 'incompleto'];
const CAMPOS_REGIAO = ['tempoInicio', 'tempoFim', 'freqMinHz', 'freqMaxHz'] as const;

type DadosRotuloValidados = {
  texto?: string;
  tipo?: string;
  certeza?: string;
  completo?: string;
  comentario?: string;
  tempoInicio?: number | null;
  tempoFim?: number | null;
  freqMinHz?: number | null;
  freqMaxHz?: number | null;
};

function lerDadosRotulo(
  body: Record<string, unknown> | undefined,
  exigirTexto: boolean
): { dados?: DadosRotuloValidados; erro?: string } {
  const b = body ?? {};
  const dados: DadosRotuloValidados = {};

  if (b.texto !== undefined || exigirTexto) {
    if (typeof b.texto !== 'string' || !b.texto.trim()) {
      return { erro: 'O campo "texto" é obrigatório e não pode estar vazio.' };
    }

    dados.texto = b.texto.trim();
  }

  if (b.tipo !== undefined) {
    if (typeof b.tipo !== 'string' || !TIPOS.includes(b.tipo)) {
      return { erro: 'O campo "tipo" deve ser "chamado" ou "canto".' };
    }

    dados.tipo = b.tipo;
  }

  if (b.certeza !== undefined) {
    if (typeof b.certeza !== 'string' || !CERTEZAS.includes(b.certeza)) {
      return { erro: 'O campo "certeza" deve ser "certa" ou "incerta".' };
    }

    dados.certeza = b.certeza;
  }

  if (b.completo !== undefined) {
    if (typeof b.completo !== 'string' || !COMPLETUDES.includes(b.completo)) {
      return { erro: 'O campo "completo" deve ser "completo" ou "incompleto".' };
    }

    dados.completo = b.completo;
  }

  if (b.comentario !== undefined) {
    if (typeof b.comentario !== 'string') {
      return { erro: 'O campo "comentario" deve ser um texto.' };
    }

    dados.comentario = b.comentario.trim();
  }

  const enviouRegiao = CAMPOS_REGIAO.some((c) => b[c] !== undefined);

  if (enviouRegiao) {
    const valores = CAMPOS_REGIAO.map((c) => b[c]);

    if (valores.every((v) => v === null)) {
      dados.tempoInicio = null;
      dados.tempoFim = null;
      dados.freqMinHz = null;
      dados.freqMaxHz = null;
    } else {
      if (!valores.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) {
        return {
          erro: 'A caixinha precisa de tempoInicio, tempoFim, freqMinHz e freqMaxHz numéricos (>= 0).'
        };
      }

      const [tempoInicio, tempoFim, freqMinHz, freqMaxHz] = valores as number[];

      if (tempoInicio >= tempoFim || freqMinHz >= freqMaxHz) {
        return {
          erro: 'A caixinha precisa ter início < fim e frequência mínima < máxima.'
        };
      }

      dados.tempoInicio = tempoInicio;
      dados.tempoFim = tempoFim;
      dados.freqMinHz = freqMinHz;
      dados.freqMaxHz = freqMaxHz;
    }
  }

  return { dados };
}

app.get('/api/audios/:audioId/rotulos', async (req, res) => {
  try {
    const { audioId } = req.params;

    const audioExistente = await prisma.audio.findUnique({
      where: { id: audioId },
      include: { rotulos: true }
    });

    if (!audioExistente) {
      return res.status(404).json({ error: 'Áudio não encontrado.' });
    }

    return res.status(200).json(audioExistente.rotulos);
  } catch (error) {
    console.error('Erro ao listar rótulos do áudio:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao listar os rótulos.'
    });
  }
});

app.post('/api/audios/:audioId/rotulos', async (req, res) => {
  try {
    const { audioId } = req.params;
    const { texto } = req.body;

    if (typeof texto !== 'string' || !texto.trim()) {
      return res.status(400).json({
        error: 'O campo "texto" é obrigatório e não pode estar vazio.'
      });
    }

    const audioExistente = await prisma.audio.findUnique({
      where: { id: audioId }
    });

    if (!audioExistente) {
      return res.status(404).json({
        error: 'Áudio não encontrado para vincular o rótulo.'
      });
    }

    const resultado = lerDadosRotulo(req.body, true);

    if (resultado.erro) {
      return res.status(400).json({ error: resultado.erro });
    }

    const dados = resultado.dados!;

    const novoRotulo = await prisma.rotulo.create({
      data: {
        ...dados,
        texto: dados.texto as string,
        audioId
      }
    });

    return res.status(201).json({
      message: 'Rótulo criado com sucesso!',
      rotulo: novoRotulo
    });
  } catch (error) {
    console.error('Erro ao criar rótulo:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao criar o rótulo.'
    });
  }
});

app.put('/api/rotulos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { texto } = req.body;

    if (texto !== undefined && (typeof texto !== 'string' || !texto.trim())) {
      return res.status(400).json({
        error: 'O campo "texto" não pode estar vazio.'
      });
    }

    const rotuloExistente = await prisma.rotulo.findUnique({
      where: { id }
    });

    if (!rotuloExistente) {
      return res.status(404).json({ error: 'Rótulo não encontrado.' });
    }

    const resultado = lerDadosRotulo(req.body, false);

    if (resultado.erro) {
      return res.status(400).json({ error: resultado.erro });
    }

    const dados = resultado.dados!;

    const rotuloAtualizado = await prisma.rotulo.update({
      where: { id },
      data: dados
    });

    return res.status(200).json({
      message: 'Rótulo atualizado com sucesso!',
      rotulo: rotuloAtualizado
    });
  } catch (error) {
    console.error('Erro ao atualizar rótulo:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao atualizar o rótulo.'
    });
  }
});

app.delete('/api/rotulos/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const rotuloExistente = await prisma.rotulo.findUnique({
      where: { id }
    });

    if (!rotuloExistente) {
      return res.status(404).json({ error: 'Rótulo não encontrado.' });
    }

    await prisma.rotulo.delete({
      where: { id }
    });

    return res.status(200).json({
      message: 'Rótulo excluído com sucesso!'
    });
  } catch (error) {
    console.error('Erro ao excluir rótulo:', error);
    return res.status(500).json({
      error: 'Erro interno do servidor ao excluir o rótulo.'
    });
  }
});

app.listen(port, () => {
  console.log(`Servidor rodando na porta ${port}`);
});