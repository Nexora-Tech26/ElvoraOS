from pathlib import Path
import tempfile
import sys
import unittest
sys.path.insert(0,'image/ubuntu/app-suite')
import elvora_manager as manager

class Hardware(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
    def write(self,name,value):
        path=self.root/name
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(value)
    def scan(self):
        return manager.hardware(self.root/'sys',self.root/'proc')
    def test_empty_vm(self):
        data=self.scan()
        self.assertIn('No PCI',data['Graphics'][0][1])
        self.assertIn('No readable',data['Temperatures'][0][1])
        self.assertEqual(dict(data['Diagnostics'])['Secure Boot'],'Unknown')
    def test_hybrid(self):
        for slot,vendor in [('0','0x8086'),('1','0x10de')]:
            base='sys/bus/pci/devices/'+slot
            self.write(base+'/class','0x030000')
            self.write(base+'/vendor',vendor)
            self.write(base+'/device','0x1234')
        (self.root/'sys/bus/pci/devices/0/driver').symlink_to(self.root/'drivers/i915')
        data=self.scan()
        self.assertEqual(len(data['Graphics']),2)
        self.assertIn('i915',data['Graphics'][0][1])
        self.assertIn('NVIDIA',dict(data['Diagnostics'])['Check graphics driver'])
    def test_sensors(self):
        base='sys/class/hwmon/hwmon0/'
        self.write(base+'name','coretemp')
        self.write(base+'temp1_label','CPU <package>')
        self.write(base+'temp1_input','42300')
        self.write(base+'temp2_input','bad')
        self.write(base+'temp3_input','999000')
        self.assertEqual(self.scan()['Temperatures'],[('coretemp · CPU <package>', '42.3 °C')])
        self.write(base+'temp1_input','50000')
        self.assertEqual(self.scan()['Temperatures'][0][1],'50.0 °C')
    def test_arm(self):
        self.write('sys/firmware/devicetree/base/model','ARM board\0')
        self.write('proc/cpuinfo','Hardware : Example ARM\nSerial : private')
        data=self.scan()
        self.assertEqual(data['System'],[('Computer','ARM board'),('Processor','Example ARM')])
        self.assertNotIn('private',str(data))

unittest.main()
