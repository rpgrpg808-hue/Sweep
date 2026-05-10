const { Client, GatewayIntentBits, Events, PermissionFlagsBits } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

const TOKEN = process.env.TOKEN;

// 🧹 Bot hazır
client.once(Events.ClientReady, (readyClient) => {
  console.log(`🧹 ${readyClient.user.tag} okulu süpürmeye başladı!`);
  client.user.setActivity('koridorları 🧹', { type: 2 }); // "Dinliyor" modu
});

// 🚪 Yeni üye katılınca hoş geldin + öğrenci rolü ver
client.on(Events.GuildMemberAdd, async (member) => {
  try {
    // Öğrenci rolünü isme göre bul
    const ogrenciRol = member.guild.roles.cache.find(r => r.name === '「🎒」Öğrenci');
    if (ogrenciRol) {
      await member.roles.add(ogrenciRol);
    }

    // Duyurular kanalını bul
    const duyuruKanal = member.guild.channels.cache.find(c => c.name === '「📣」duyurular');
    const kuralKanal = member.guild.channels.cache.find(c => c.name === '「📋」okul-kurallari');

    if (duyuruKanal) {
      await duyuruKanal.send({
        content: `🧹 **Okulumuza yeni bir öğrenci katıldı!** Hoş geldin ${member}!
Kuralları ${kuralKanal ? `<#${kuralKanal.id}>` : 'kurallar'} kanalından okuyabilirsin.
Teneffüste görüşürüz! 🍎`
      });
    }
  } catch (error) {
    console.error('Hoş geldin hatası:', error);
  }
});

// 🔪 Küfür ve spam için basit filtre (opsiyonel, okulda temizlik şart)
const yasakliKelimeler = ['küfür1', 'küfür2']; // Kendi istediğin kelimeleri ekleyebilirsin
const spamLimit = new Map();

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  // Yasaklı kelime kontrolü
  const icerik = message.content.toLowerCase();
  if (yasakliKelimeler.some(kelime => icerik.includes(kelime))) {
    await message.delete().catch(() => {});
    return message.channel.send(`🧹 ${message.author}, burası okul! Lütfen temiz konuş.`).then(msg => setTimeout(() => msg.delete(), 5000));
  }

  // Spam koruması (3 saniyede 5 mesaj)
  const now = Date.now();
  if (!spamLimit.has(message.author.id)) {
    spamLimit.set(message.author.id, []);
  }
  const timestamps = spamLimit.get(message.author.id).filter(t => now - t < 3000);
  timestamps.push(now);
  spamLimit.set(message.author.id, timestamps);

  if (timestamps.length > 5) {
    await message.member?.timeout(60_000, 'Spam yapma!').catch(() => {});
    await message.channel.send(`🧹 ${message.author}, koridorları kirletme! 1 dakika mola.`);
    spamLimit.set(message.author.id, []);
  }
});

// 🧽 /temizlik komutu
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'temizlik') {
    // Sadece öğretmen veya hademe kullanabilir
    const yetkiliRoller = ['「👑」Müdür', '「🍎」Öğretmen', '「🧹」Hademe'];
    const uye = interaction.member;
    const yetkili = uye.roles.cache.some(rol => yetkiliRoller.includes(rol.name));

    if (!yetkili) {
      return interaction.reply({ content: '🧹 Üzgünüm, sadece personel süpürebilir!', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: false });
    try {
      const mesajlar = await interaction.channel.bulkDelete(10, true);
      await interaction.editReply(`🧹 **Süpür süpür süpür!** ${mesajlar.size} mesaj silindi. Her yer pırıl pırıl!`);
    } catch (error) {
      await interaction.editReply('🧹 Süpürge arızalandı, daha yeni mesajları silemem!');
    }
  }
});

// Slash komutları yükle
const { SlashCommandBuilder, Routes, REST } = require('discord.js');
const CLIENT_ID = process.env.CLIENT_ID;
const commands = [
  new SlashCommandBuilder()
    .setName('temizlik')
    .setDescription('Koridoru süpür ve son 10 mesajı sil (Sadece personel)')
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    console.log('🧹 Slash komutlar yükleniyor...');
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log('✅ Temizlik komutu hazır.');
  } catch (error) {
    console.error('Komut yükleme hatası:', error);
  }
})();

client.login(TOKEN);
